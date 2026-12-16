
# 🚀 Star Catcher

**Star Catcher** is a computer vision-based arcade game that allows players to control the game using real-time hand movements through a webcam.

The game uses MediaPipe to track hand movements and OpenCV for camera processing. These movements are sent to the browser game through WebSockets to control the player.

## 🎮 Features

- Real-time hand tracking using a webcam.
- Gesture-based game controls.
- Interactive arcade gameplay.
- Multiple difficulty levels.
- Score, lives, and level system.
- Power-ups and boss battles.
- Sound effects and visual effects.
- Keyboard, mouse, and touch support.

## 🛠️ Technologies Used

- Python
- OpenCV
- MediaPipe
- FastAPI
- WebSockets
- JavaScript
- HTML5
- CSS3

## 📁 Project Structure

```text
Star-Catcher/
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── game.js
│
├── hand_landmarker.task
├── main.py
├── server.py
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/waseem-ullah70/Star-Catcher.git
```

### 2. Open the project folder

```bash
cd Star-Catcher
```

### 3. Create a virtual environment

```bash
python -m venv venv
```

### 4. Activate the virtual environment

**Windows PowerShell:**

```powershell
.\venv\Scripts\Activate.ps1
```

### 5. Install dependencies

```bash
pip install opencv-python mediapipe fastapi uvicorn websockets
```

## ▶️ Run the Game

### Start the Python server

```bash
python server.py
```

### Open the frontend

Open `frontend/index.html` using VS Code Live Server.

Then click **Start Mission** in your browser and control the game using your hand movements.

Make sure your webcam is connected and both the Python server and Live Server are running.

## 👨‍💻 Developer

**Waseem Ullah**

GitHub: [@waseem-ullah70](https://github.com/waseem-ullah70)

## 📌 Project Purpose

This project was developed as a practical exploration of computer vision, hand tracking, real-time communication, and interactive game development.
