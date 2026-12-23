# Shadow Clone Jutsu AR

**Make the hand seal and your screen fills with shadow clones of you.** A webcam effect inspired by Naruto, running fully in the browser.

**[Try it live](https://bhavishyasingla1.github.io/jutsu-web/)** (needs a webcam)

![One person in front with many shadow clones behind](docs/screenshots/clones.jpg)

## How to use

1. Open the live link, allow the camera and press **Start Experience**.
2. Sit so your head and shoulders are in the frame.
3. Bring both hands together and cross your fingers like the picture on the screen.
4. Smoke appears, then your clones.

![Start screen showing the hand seal to copy](docs/screenshots/start.jpg)

## Run it on your computer

Browsers only allow the camera on `https` or `localhost`, so start a small local server instead of double-clicking the file:

```bash
git clone https://github.com/bhavishyasingla1/jutsu-web.git
cd jutsu-web
python3 -m http.server 8000
```

Open `http://localhost:8000` and allow the camera.

## How it works

- **MediaPipe Hands** checks if both hands are making the crossed-finger seal.
- **MediaPipe Selfie Segmentation** cuts you out from your background.
- The canvas draws that cut-out many times at different sizes, smaller ones at the back, with you in front.
- There is a 3-second gap between two jutsus, so it does not fire again and again.

## Good to know

- There is no sound file in this repo. To add sound, put your own file at `assets/jutsu_sound.mp3`.
- This is a fan project for learning. Naruto belongs to its owners.

## Privacy

The camera is only used inside your browser. No video is uploaded or saved.

---

Made by [Bhavishya Singla](https://bhavishyasingla.com). I build things with AI and show you how. [GitHub](https://github.com/bhavishyasingla1) · [LinkedIn](https://www.linkedin.com/in/bhavishyasingla1/)
