# 🥊 Juego3DIA — Arcade Beat 'em Up (Final Fight Style)

A 2.5D arcade **Beat 'em Up** game built with **TypeScript**, **PixiJS (WebGL)**, and **Howler.js**, inspired by 16-bit classics like *Final Fight* and *Streets of Rage*.

Play as **Mario** across 3 seamless nocturnal urban zones (Back Alley, Subway Entrance, and Industrial Warehouse), chain 7-hit combos, smash street props to recover health, and fight waves of thugs powered by tactical group AI.

---

## 🎮 Controls

| Action | Key | Description |
| :--- | :---: | :--- |
| **Move** | `W` `A` `S` `D` | 4-directional movement across the 2.5D street plane |
| **Run (Sprint)** | `A+A` / `D+D` | Double-tap left or right quickly to sprint |
| **Combo (7 Hits)** | `O` | Chain jabs, knee strikes, kicks, and a heavy finisher (advances on hit-confirm) |
| **Jump** | `J` | Vertical jump |
| **Flying Jump Kick** | `J` + `O` | Press attack while airborne |
| **Dash Shove** | Run + `O` | High-speed shoulder tackle that knocks down enemies in front |
| **Block (Guard)** | `K` | Hold to guard against frontal attacks |
| **Special Attack** | `C` | Radial burst attack that knocks back surrounding enemies |
| **Mute / Unmute** | `M` | Toggle background music and sound effects |
| **Pause** | `P` | Pause or resume gameplay |

---

## ✨ Key Features

* **WebGL Rendering with PixiJS:** Smooth 60+ FPS rendering featuring dynamic depth sorting (`Z-Sorting` by Y-axis), ground shadows, warm streetlamp lighting halos, and impact spark particles.
* **Zone Progression (`Camera Lock`):** Fight through a continuous 5,760 px urban avenue split into 3 distinct stage backdrops (`bg_street`, `bg_subway`, `bg_boss`) with ambush locks and classic `GO ->` prompts.
* **Arcade Combat System:** Hit-confirmed 7-hit combo chains, knockdown physics, wake-up invulnerability frames, impact hit-stop, and screen shake.
* **Tactical Group AI:** Up to 2 enemies engage frontally at a time while others circle and flank the player, featuring standard thugs and high-HP tank variants.
* **Breakable Props:** Smash trash cans and wooden crates to uncover food pickups and restore health.
* **Procedural 16-Bit Audio:** Real-time synthesized chiptune/synthwave background music and layered impact SFX powered by Web Audio API and Howler.js.

---

## 🛠️ Tech Stack

* **TypeScript** + **Vite**
* **PixiJS v8** (WebGL 2D/2.5D graphics engine)
* **Howler.js** & **Web Audio API** (Audio management and procedural synthesis)
* **Vitest** (Unit testing)

---

## 🚀 Getting Started

1. **Clone the repository:**
   ```bash
   git clone https://github.com
   cd JuegoRetro
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Play in your browser:**
   Open `http://localhost:5173`.

---

## 🧪 Testing & Build

* **Run unit tests:** `npm test`
* **Run TypeScript typecheck:** `npm run typecheck`
* **Build for production:** `npm run build`
