🐍 TileSnake.io

<p align="center">
<strong>CLAIM. CONQUER. DOMINATE.</strong>
<br />
A neon-powered multiplayer territory battle.
<br /><br />
<a href="https://tilesnake-io.artisk2309-e69.workers.dev/">🎮 PLAY TILE SNAKE</a>
·
<a href="https://github.com/FearStudio/TileSnake.io/issues">🐛 REPORT A BUG</a>
</p>

🌌 About the Game

TileSnake.io is a fast-paced multiplayer territory-control game where strategy, timing, and survival determine who dominates the arena.

Take control of your own snake, expand your coloured territory, capture powerful towers, and eliminate opponents by cutting their exposed trails.

Every move matters. Venture too far from your territory and you risk losing everything. Play smart, take calculated risks, and become the biggest force on the map.

Built with JavaScript, HTML5 Canvas, and WebSockets, TileSnake.io brings competitive snake gameplay to your browser.

✨ Features
🐍 Multiplayer Battles – Compete against other players in real-time.
🗺️ Territory Expansion – Draw loops outside your territory and return safely to claim new land.
⚔️ Trail Elimination – Cut through opponents' exposed trails to eliminate them.
🏰 Capturable Towers – Surround towers to claim them and expand your influence across the arena.
⚡ Random Power-ups – Collect temporary speed boosts and shields.
🤖 AI Opponents – Battle against bots with different behaviours and strategies.
🎯 Live Statistics – Track your territory percentage, kills, and personal bests.
📨 Room Invitations – Create and share invite links to join the same game.
📱 Mobile Support – Play using touchscreen swipe controls.
🎵 Sound & Music – Immersive background music and gameplay sound effects.
⚙️ Customisable Settings – Adjust music, sound effects, interface size, and minimap size.
🎮 How to Play

Your objective is simple: claim as much territory as possible while staying alive.

Start inside your coloured territory.
Move outside your territory to create an exposed trail.
Draw a loop and return to your own land.
Everything enclosed by your completed loop becomes yours.
Attack opponents by crossing their exposed trails.
Capture towers to gain additional territory and strategic advantages.
Collect power-ups to improve your chances of survival.

Be careful: Your exposed trail is vulnerable. If an opponent crosses it, you're eliminated!

🕹️ Controls
Action	Control
Move	W A S D
Move	Arrow Keys
Stop	Space
Stop	Tap (Mobile)
Move	Swipe (Mobile)
Open Settings	P

You can also stop by pressing the opposite direction. Once stopped, you can turn in any direction except directly back onto your own trail.

⚡ Power-ups

Two temporary power-ups spawn around the arena:

Power-up	Effect
🟡 Speed	Temporarily increases movement speed.
🔵 Shield	Temporarily protects you from attacks.

Collect them by moving over them. Use them strategically when expanding territory or escaping dangerous situations.

🏰 Towers & Beacons

Towers are important strategic objectives scattered across the map.

Surround a tower with your territory to capture it.
Capturing a tower claims additional surrounding territory.
Owned towers can fire their colour outward.
Watch their recharge and firing indicators.

Controlling towers can give you a significant advantage over your opponents.

🚀 Getting Started

Want to run TileSnake.io locally or contribute to development?

Requirements
Node.js 18 or newer
npm
A modern web browser
Installation

1. Clone the repository

bash
git clone https://github.com/FearStudio/TileSnake.io.git


2. Enter the project directory

bash
cd TileSnake.io


3. Install dependencies

bash
npm install


4. Start the multiplayer server

bash
npm start


The WebSocket server runs on port 8080 by default.

5. Open the game

Open index.html in a browser or serve it using a local static web server.

The local game client automatically connects to:

text
ws://localhost:8080


Make sure the multiplayer server is running before joining a game.

🛠️ Technology Stack
Technology	Purpose
HTML5	Game structure
CSS3	Interface and visual styling
JavaScript	Game logic and rendering
HTML5 Canvas	Real-time game graphics
Node.js	Multiplayer backend
WebSockets (ws)	Real-time communication
CrazyGames SDK	Platform integration
Project Structure
text
TileSnake.io/
│
├── index.html              # Game client and interface
├── server.js               # Multiplayer game server
├── package.json            # Dependencies and scripts
├── CNAME                   # Custom domain configuration
│
├── Neon_Snake_Loop.mp3     # Gameplay music
├── loadingtomenusong.mp3   # Menu music
└── towerclaimed.mp3        # Tower capture sound

🌍 Deployment

TileSnake.io uses a separate frontend and multiplayer backend.

Frontend: Deploy index.html and the associated static assets to a static hosting provider.
Backend: Run server.js on a Node.js hosting provider with WebSocket support.

The production client uses a secure WebSocket connection by default.

To connect the client to a different WebSocket server, provide the ws query parameter:

text
https://your-game-domain.com/?ws=wss://your-server.com


For local development, the client automatically uses ws://localhost:8080.

Important: Ensure your hosting provider supports persistent WebSocket connections and that the frontend uses wss:// when served over HTTPS.

🤝 Contributing

Contributions, suggestions, and bug reports are welcome!

If you'd like to contribute:

Fork the repository.
Create a feature branch.
Make your changes.
Test your changes locally.
Submit a pull request.

For bugs or feature suggestions, please open an issue:

GitHub Issues

🐛 Bug Reports & Feedback

Found a bug? Have an idea that could make TileSnake.io better?

Feel free to open an issue on GitHub. Feedback and suggestions are always appreciated.

📜 License

No license has currently been specified in this repository.

Please contact the repository owner regarding permissions for redistribution, modification, or commercial use.

❤️ Credits

Developed by Fear Studio

Thanks to everyone who plays, tests, and supports TileSnake.io.

If you enjoy the game, consider giving the repository a ⭐ on GitHub!

<p align="center">
<strong>🐍 TILE SNAKE</strong>
<br />
<em>Claim your territory. Protect your trail. Own the arena.</em>
<br /><br />
<a href="https://tilesnake-io.artisk2309-e69.workers.dev/">PLAY NOW</a>
·
<a href="https://github.com/FearStudio/TileSnake.io">GITHUB REPOSITORY</a>
</p>
