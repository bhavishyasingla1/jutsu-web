# Shadow Clone Jutsu AR

Welcome to the **Shadow Clone Jutsu AR** application! This is a web-based Augmented Reality (AR) experience that allows users to perform the iconic Shadow Clone Jutsu (Kage Bunshin no Jutsu) from Naruto. Using computer vision and hand tracking, the app detects when you form the appropriate hand seal and visually spawns multiple shadow clones of yourself on screen, accompanied by authentic visuals and sound effects.

## ✨ Features

- **Real-time Hand Pose Normalization:** Uses Google's MediaPipe to detect hand coordinate positions directly from your webcam.
- **Selfie Segmentation:** Accurately cuts out the user from the background to create high-quality shadow clones.
- **Dynamic Clone Generation:** When the hand seal is triggered, 7 to 9 clone variants are placed strategically around the original user, without colliding with each other.
- **Naruto Theme & Aesthetics:** A stylized interface featuring custom fonts (Permanent Marker & Teko), smoke effects, and a custom Naruto logo.
- **Immersive Effects:** Triggers a sound effect when the jutsu is activated, bringing the anime experience to life.

## 🛠️ Technologies Used

- **HTML5 / Canvas API:** Core rendering engine for the UI and the AR video stream.
- **Vanilla CSS3:** Custom styles to craft the theme, animations, and overlays.
- **Vanilla JavaScript:** Application logic binding the AR models, audio triggers, and DOM updates.
- **MediaPipe (by Google):**
  - `Hands`: To detect finger landmarks and recognize the hand seal.
  - `Selfie Segmentation`: To separate the user from their background and draw the clones.
  - `Camera Utils & Drawing Utils`: Helper functions for managing the camera feed and rendering landmarks.

## 🚀 How to Run Locally

Since this application utilizes the device's webcam and requires loading external assets, you will need a local web server to run it. 

### Using Node.js / NPX:
```bash
# Navigate to the project directory
cd /path/to/jutsu-web

# Serve the folder using a static server
npx serve .
```

### Using Python:
```bash
# Python 3
python -m http.server 8000
```

Once the server is running, open your browser and navigate to `http://localhost:8000` or the address provided by `npx serve`.

## 🥷 How to Use

1. **Allow Camera Access:** Upon loading the page, the application will initialize and request permission to use your webcam.
2. **Click Start:** Click the "Start Experience" button to clear the introduction screen.
3. **Perform the Seal:** Bring your hands together in front of the camera, replicating the cross-fingers seal pattern shown on the screen guide.
4. **Jutsu Activation!:** When the correct seal is detected:
   - The sound effect will trigger.
   - Smoke particles will briefly appear.
   - 7 to 9 shadow clones (segmented copies of yourself) will materialize around you.

## 📂 File Structure

```text
jutsu-web/
├── index.html        # Main HTML layout, imports, and UI templates
├── style.css         # Styling for the HUD, loading screen, and AR overlays
├── script.js         # Core logic: Setup, Camera loop, MediaPipe handlers
└── assets/           # Directory for audio and visual assets
    ├── naruto_logo.svg         # The Naruto logo shown in top right
    ├── shadow_clone_seal.png   # Hand seal guide image
    └── jutsu_sound.mp3         # Jutsu activation sound effect
```

## ⚠️ Notes
- Hand tracking and segmentation are performed entirely client-side using WebAssembly and WebGL, which ensures privacy since no image data leaves your device.
- For the best experience, ensure that you are in a well-lit area so your hands and face can be easily tracked by MediaPipe. 

---
*Created as part of an Advanced Agentic Coding session designed to polish and perfect a legendary anime AR experience.*
