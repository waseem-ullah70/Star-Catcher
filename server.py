
import cv2
import mediapipe as mp
import time
import asyncio
import threading
import uvicorn

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

clients = []
latest_position = {"x": 0.5, "detected": False}

HAND_CONNECTIONS = [
    (0,1), (1,2), (2,3), (3,4),
    (0,5), (5,6), (6,7), (7,8),
    (5,9), (9,10), (10,11), (11,12),
    (9,13), (13,14), (14,15), (15,16),
    (13,17), (17,18), (18,19), (19,20),
    (0,17)
]

def hand_tracking():
    global latest_position

    BaseOptions = mp.tasks.BaseOptions
    HandLandmarker = mp.tasks.vision.HandLandmarker
    HandLandmarkerOptions = mp.tasks.vision.HandLandmarkerOptions
    RunningMode = mp.tasks.vision.RunningMode

    options = HandLandmarkerOptions(
        base_options=BaseOptions(
            model_asset_path="hand_landmarker.task"
        ),
        running_mode=RunningMode.VIDEO,
        num_hands=1
    )

    camera = cv2.VideoCapture(0)

    if not camera.isOpened():
        print("Cannot open webcam")
        return

    start_time = time.time()

    with HandLandmarker.create_from_options(options) as landmarker:
        while True:
            success, frame = camera.read()

            if not success:
                break

            frame = cv2.flip(frame, 1)

            height, width, _ = frame.shape
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

            mp_image = mp.Image(
                image_format=mp.ImageFormat.SRGB,
                data=rgb
            )

            timestamp = int((time.time() - start_time) * 1000)

            result = landmarker.detect_for_video(
                mp_image, timestamp
            )

            if result.hand_landmarks:
                hand = result.hand_landmarks[0]

                palm_x = hand[9].x
                # Draw connections between hand joints
                for start, end in HAND_CONNECTIONS:
                   x1 = int(hand[start].x * width)
                   y1 = int(hand[start].y * height)

                   x2 = int(hand[end].x * width)
                   y2 = int(hand[end].y * height)

                   cv2.line(frame, (x1, y1), (x2, y2), (255, 255, 0), 3)
                # Draw glowing nodes on every hand joint
                for point in hand:
                   x = int(point.x * width)
                   y = int(point.y * height)

   
                   cv2.circle(frame, (x, y), 10, (255, 100, 0), -1)

    
                   cv2.circle(frame, (x, y), 5, (255, 255, 255), -1)

                latest_position = {
                    "x": palm_x,
                    "detected": True
                }

                cv2.circle(
                    frame,
                    (int(palm_x * width), int(hand[9].y * height)),
                    12,
                    (0, 255, 0),
                    -1
                )

                cv2.putText(
                    frame,
                    "HAND DETECTED",
                    (20, 50),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (0, 255, 0),
                    2
                )
            else:
                latest_position = {
                    "x": 0.5,
                    "detected": False
                }

                cv2.putText(
                    frame,
                    "SHOW YOUR HAND",
                    (20, 50),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (0, 0, 255),
                    2
                )

            cv2.imshow("Star Catcher - Hand Control", frame)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    camera.release()
    cv2.destroyAllWindows()


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    clients.append(websocket)

    try:
        while True:
            await websocket.send_json(latest_position)
            await asyncio.sleep(0.03)

    except WebSocketDisconnect:
        pass

    finally:
        if websocket in clients:
            clients.remove(websocket)


if __name__ == "__main__":
    camera_thread = threading.Thread(
        target=hand_tracking,
        daemon=True
    )
    camera_thread.start()

    uvicorn.run(app, host="127.0.0.1", port=8000)
