# Fog Mirror

**[Try Fog Mirror online](https://fog-mirror-red.vercel.app/)**

A live, mirrored camera view over a changing mountain lake. Blow toward the microphone to mist the glass, point with your index finger to draw, sweep an open palm to wipe, or form a two-handed heart to reveal a glowing heart or a blooming flower.

## Run locally

From the project directory, run

```sh
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000) in desktop Chrome or Edge. For loopback-only access, append `--bind 127.0.0.1` to the command. Stop the server with Ctrl+C. For hosting, serve `index.html` as a static page over HTTPS. Opening a file directly is unsupported.

1. Type a city name. Choose a match by clicking it or using the arrow keys and Enter.
2. Press **Start** to confirm the city, then allow camera and microphone access. The first run downloads the vision models. The room may be visible while the background loads.
3. Each session starts with a 55% mist layer. Let the microphone measure normal room noise for two seconds before blowing. Use **Change city** to update the view during a session. **Exit** stops capture.

The app is one HTML file with inline CSS and JavaScript. There is no build, package installation, account, API key or application server. Internet access is required for city search and model downloads.

## Controls

| Action | Result |
| --- | --- |
| Blow toward the microphone for at least 300 ms or hold Space | Add condensation near the mouth |
| Extend your index finger and curl the other three fingers | Move your fingertip to draw. Bend the index finger to stop. Adjust **brush** from 7 to 38 CSS pixels |
| Hold up at least three fingers, relax your thumb and sweep | Clear a broad area of fog |
| Bring both index tips together above touching thumbs | Hold for half a second to see a pulsing heart or blooming flower. Release and wait out the two-second cooldown to repeat |
| C or Clear | Remove condensation |
| D | Toggle diagnostics and simulation controls |
| Escape | Dismiss city selection or exit the mirror |

In diagnostics, select any sky and precipitation pair, or trigger **Heart** or **Flower**. The **Time** and **Weather** entries restore live values. Overrides remain active if the panel is hidden and reset on exit.

## Rendering and tracking

One animation loop draws the sky, precipitation, foreground, frost and magic particles in order. A separate HTML overlay holds the controls. The procedural sky is cached and cross-fades when its time range changes. Weather updates do not recreate the camera or fog canvas.

- MediaPipe Image Segmenter runs on reduced, unmirrored video frames. A temporally smoothed confidence mask with blurred edges clips the camera layer. The mask, image and landmarks share a centered cover crop and horizontal reflection.
- Hand and face trackers sample the uncomposited camera. They skip duplicate frames and keep a single request in flight per tracker. The legacy engines use separate blank local documents to isolate their WebAssembly loaders. The segmenter initializes first.
- Press **D** to see the active vision engine. The default MediaPipe libraries require WebGL for frame transfer even with CPU inference. If WebGL 2 is unavailable, the segmentation context is lost, or a tracker reports a WebGL failure, the mirror switches to **Software (WASM)**. A local worker runs the MediaPipe models through TensorFlow.js 4.22.0 with the WASM backend, using hand-pose-detection 2.0.1, face-detection 1.0.3 and body-segmentation 1.0.2. This path downloads extra assets from jsDelivr and TensorFlow Hub. It processes one reduced frame at a time and stops on exit. The camera, weather and existing fog stay in the same session.
- An AudioWorklet measures RMS amplitude every 20 ms with echo cancellation, gain control and noise suppression disabled. The first two seconds establish a room noise floor using the 75th percentile of the readings. The floor continues to adapt during quiet periods. The detector requires at least 300 ms of sustained input above both a minimum level and a room-relative threshold. Keystrokes reset detection and suppress audio triggers for 300 ms. Space works independently, even during calibration.
- The fog mask starts at 55% opacity and never fades during a session. Blowing or holding Space adds mist. Drawing and wiping remove it locally, and Clear removes it everywhere. The cleared areas stay clear until another breath or Space adds fog. Resizing and city changes preserve the mask.
- Frost uses an effective 18 CSS pixel blur, 1.18 brightness and a 62% warm white tint (RGB 242, 238, 231). Each breath adds 12 soft blobs every other frame, with 36% opacity per blob. Stronger breaths enlarge the blobs. The mirror requests a face position every fifth frame and moves the mist center 40% toward the mouth per frame.
- Heart geometry uses hand-relative distances. Adjust `HEART` in the rules script for gap, opening, symmetry, hold and cooldown thresholds. A candidate suppresses wiping and drawing. Pointing takes priority over an open palm.
- Keep the thumb and index tips apart when pointing or wiping. A small star follows the drawing fingertip. Palm recognition allows one curled finger and a relaxed thumb. Moving two CSS pixels starts wiping. Tracking gaps of up to 250 ms preserve the sweep. Large position jumps reset the stroke.
- Each heart gesture has an equal chance of producing a glowing heart or a blooming flower. The shape appears between the hands, then scatters into 25–40 small hearts or petals. The animation lasts about four seconds. The cap is 120 magic particles.

Pinned dependencies are [Hands 0.4.1675469240](https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/), [Face Detection 0.4.1646425229](https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/), [Tasks Vision 0.10.22-rc.20250304](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/) and the [float16 SelfieSegmenter model, version 1](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite).

## Weather and privacy

Weather data by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). City data via Open-Meteo and [GeoNames](https://www.geonames.org/). This personal project uses the non-commercial service and simplifies observations into three visual modes.

- [Geocoding](https://open-meteo.com/en/docs/geocoding-api) uses `https://geocoding-api.open-meteo.com/v1/search` with the typed name, `count=5`, `language=en` and `format=json`. A short delay avoids requesting on every keystroke. City, region and country appear in the matches.
- [Current weather](https://open-meteo.com/en/docs) uses `https://api.open-meteo.com/v1/forecast` with the selected latitude and longitude, `timezone=auto` and `current=temperature_2m,weather_code,rain,showers,snowfall`. Requests run on confirmation, every 15 minutes and on retry. City changes abort obsolete requests and replace timers.
- The selected geocoding result supplies the IANA timezone. The forecast grid may report a neighboring zone. `Intl.DateTimeFormat` computes the 24-hour local time each minute. Fixed artistic intervals are night 18:00–04:59, sunrise 05:00–07:59, daylight 08:00–15:59 and sunset 16:00–17:59.
- Snow takes priority over rain, including when measurements and codes disagree. Cloud and atmospheric fog use the clear visual mode. A failed refresh keeps the last reading for that city. Without a reading, the mirror uses the city-local sky and offers **Retry**.

Camera and microphone inputs are processed locally. The page does not use GPS, analytics or persistent user storage. Open-Meteo receives city queries and selected coordinates. The model hosts receive normal asset requests. No audio, camera images or landmark data are sent to them.

## Limitations

Camera access is required. If access is denied, change site permissions and start again. Without a microphone, hold Space. Without segmentation, the ordinary webcam view remains visible. Without hand tracking, gestures are unavailable. WebGL support, hardware, browser settings, lighting, hand occlusion and microphone processing affect results. Speech and room noise can trigger the amplitude detector. Hair and fingers can lose detail at mask edges. A physical camera and microphone are needed to evaluate real-world accuracy and frame rate.

## Automated checks

With Node.js 18 or newer installed, run `node --test tests.mjs`. These dependency-free tests extract the inline rules, check script syntax, and exercise crop coordinates, breath thresholds, hand geometry, heart timing, local hours, timezones, precipitation priority and invalid API data.

## Manual camera checks

Use a physical device for this checklist. Simulated video does not establish gesture accuracy.

1. Start in good light. Move left and right, then resize the window. Verify a natural aspect ratio, mirrored motion and alignment of the fingertip star. Check hair, hands and fast movements against rain and snow.
2. Open diagnostics. Check that the initial mist stays unchanged during calibration, normal breathing, typing and brief sounds. Blow steadily for half a second, then stop. Confirm the fog follows the mouth, builds in density and stays at the same opacity after a minute. Press C and confirm the mirror stays clear until the next blow or Space.
3. Point with your index finger and draw slow curves and quick strokes at several distances. Curl the finger and confirm the line ends. A pinch should leave the fog intact. Sweep an open palm twice and check that broad passes remove more fog without a thin pen mark or a palm overlay. A closed fist should leave the fog intact.
4. Hold a heart for several seconds. Check for one large animation, then release, wait and repeat. Confirm neither a palm nor a pinch triggers magic. Try both debug effects and verify they expire without changing the drawing.
5. Try all four sky choices with each of clear, rain and snow. Check that precipitation stays behind the person. Change between distant cities mid-drawing. Confirm local time, continuity of the drawing and uninterrupted capture.
6. Exit, check that capture indicators turn off and restart.
7. Test denied camera and microphone permissions separately. Block the segmentation model to check fallback. Block the weather endpoint after choosing a city, then restore it and retry. Test again with an existing reading to check the stale-data notice.
8. In a separate test browser with WebGL disabled, start the mirror and press **D**. Verify software tracking and active segmentation without a graphics alert. Try each gesture, exit, then restart.
