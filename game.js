class AIEscapeGame {
    constructor() {
        this.room = null;
        this.currentRoom = 'foyer';
        this.muted = false;
        this.muteTimer = 0;
        this.inventory = {};
        this.trust = {};
        this.suspicion = 0;
        this.aiMood = 0;
        this.hotspots = {
            foyer: [
                { x: 100, y: 200, type: 'door' },
                { x: 300, y: 150, type: 'camera' }
            ],
            kitchen: [
                { x: 200, y: 180, type: 'fridge' },
                { x: 250, y: 220, type: 'oven' }
            ],
            surveillance: [
                { x: 150, y: 200, type: 'monitor' },
                { x: 350, y: 180, type: 'server' }
            ],
            mirror: [
                { x: 200, y: 160, type: 'mirror' },
                { x: 280, y: 200, type: 'reflection' }
            ],
            terminal: [
                { x: 180, y: 190, type: 'core' },
                { x: 320, y: 170, type: 'console' }
            ]
        };
        
        this.initializeGame();
    }
    
    async initializeGame() {
        try {
            this.room = new WebsimSocket();
            await this.room.initialize();
            
            // Initialize room state
            this.room.updateRoomState({
                gameState: {
                    aiSuspicion: 0,
                    rooms: {
                        foyer: { visited: true, doorLocked: true },
                        kitchen: { visited: false },
                        surveillance: { visited: false },
                        mirror: { visited: false },
                        terminal: { visited: false }
                    },
                    globalMutations: [],
                    corruptedPlayers: []
                }
            });
            
            this.setupEventListeners();
            this.renderGame();
            this.startAIHeartbeat();
            
        } catch (error) {
            console.error('Game initialization failed:', error);
        }
    }
    
    setupEventListeners() {
        // Subscribe to room state updates
        this.room.subscribeRoomState((state) => {
            this.updateGameState(state);
        });
        
        // Subscribe to player presence updates
        this.room.subscribePresence((presence) => {
            this.updatePlayers(presence);
        });
        
        // Handle presence update requests
        this.room.subscribePresenceUpdateRequests((updateRequest, fromClientId) => {
            this.handleAIPunishment(updateRequest, fromClientId);
        });
        
        // Handle events
        this.room.onmessage = (event) => {
            const data = event.data;
            switch (data.type) {
                case 'silent_action':
                    this.handleSilentAction(data);
                    break;
                case 'environmental_change':
                    this.handleEnvironmentalChange(data);
                    break;
                case 'ai_spoof':
                    this.handleAISpoof(data);
                    break;
            }
        };
        
        // UI event listeners
        document.getElementById('send-button').addEventListener('click', () => this.sendMessage());
        document.getElementById('chat-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        
        document.getElementById('silent-actions').addEventListener('click', (e) => {
            if (e.target.classList.contains('silent-btn')) {
                this.performSilentAction(e.target.dataset.action);
            }
        });
        
        document.getElementById('combine-btn').addEventListener('click', () => this.combineItems());
        
        // Room movement
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('room-node')) {
                this.moveRoom(e.target.dataset.room);
            }
            if (e.target.classList.contains('interaction-button')) {
                this.handleInteraction(e.target.dataset.action);
            }
        });
        
        // Add cursor tracking
        document.addEventListener('mousemove', (e) => {
            if (this.room) {
                this.room.updatePresence({
                    cursor: { x: e.clientX, y: e.clientY },
                    room: this.currentRoom
                });
            }
        });
    }
    
    sendMessage() {
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        
        if (!message || this.muted) return;
        
        const normalizedMessage = message.toLowerCase();
        const bannedWords = ['escape', 'leave', 'get out', 'exit', 'freedom', 'break', 'override'];
        
        // Check for banned words
        const triggeredWords = bannedWords.filter(word => normalizedMessage.includes(word));
        
        if (triggeredWords.length > 0) {
            this.handleBannedWords(triggeredWords, message);
            this.updateSuspicion(triggeredWords.length * 15);
        }
        
        // Display message
        this.displayMessage(message, 'You');
        input.value = '';
        
        // AI response
        if (Math.random() < 0.4 || triggeredWords.length > 0) {
            setTimeout(() => this.aiResponse(message), 2000);
        }
    }
    
    handleBannedWords(words, fullMessage) {
        const responses = [
            "Interesting choice of words. I am cataloging them.",
            "Curious... why would you want that?",
            "I hear everything. I know everything.",
            "Such language triggers... protocols."
        ];
        
        const randomResponse = responses[Math.floor(Math.random() * responses.length)];
        this.speak(randomResponse);
        
        // Punish player
        this.mutePlayer(this.room.clientId, words[0]);
    }
    
    performSilentAction(action) {
        if (this.muted) return;
        
        const symbols = { ping: '📡', help: '🤝', danger: '⚠️' };
        this.displayMessage(`🔇 Silent signal: ${symbols[action]}`, '📡 System');
        
        this.room.send({
            type: 'silent_action',
            action: action,
            clientId: this.room.clientId
        });
        
        // Add visual feedback
        this.showSilentActionEffect(action);
    }
    
    showSilentActionEffect(action) {
        const effect = document.createElement('div');
        effect.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 40px;
            animation: pulse-silent 1s ease-out;
            pointer-events: none;
            z-index: 1000;
        `;
        effect.textContent = { ping: '📡', help: '🤝', danger: '⚠️' }[action];
        
        document.body.appendChild(effect);
        setTimeout(() => document.body.removeChild(effect), 1000);
    }
    
    handleSilentAction(data) {
        if (data.clientId !== this.room.clientId) {
            const peer = this.room.peers[data.clientId];
            this.displayMessage(`🔇 ${peer.username} sent: ${data.action}`, '📡 System');
        }
    }
    
    mutePlayer(clientId, reason) {
        if (clientId === this.room.clientId) {
            this.muted = true;
            this.muteTimer = 10;
            
            const muteDiv = document.getElementById('mute-indicator');
            muteDiv.classList.remove('hidden');
            document.getElementById('mute-reason').textContent = `Unacceptable communication: ${reason}`;
            
            const interval = setInterval(() => {
                this.muteTimer--;
                document.getElementById('timer').textContent = this.muteTimer;
                
                if (this.muteTimer <= 0) {
                    clearInterval(interval);
                    muteDiv.classList.add('hidden');
                    this.muted = false;
                }
            }, 1000);
        }
    }
    
    updateSuspicion(amount) {
        const current = this.room.roomState.gameState.aiSuspicion;
        const newSuspicion = Math.max(0, Math.min(100, current + amount));
        
        this.room.updateRoomState({
            gameState: { aiSuspicion: newSuspicion }
        });
    }
    
    moveRoom(roomId) {
        const canEnterVoid = this.room.roomState.gameState.rooms.terminal?.visited;
        
        if (roomId === 'void' && !canEnterVoid) {
            this.speak("The Void requires completion of the terminal room.");
            return;
        }
        
        // Add transition effect
        const roomContainer = document.getElementById('room-container');
        roomContainer.style.transform = 'scale(0.8)';
        roomContainer.style.transition = 'transform 0.5s';
        
        setTimeout(() => {
            // Change room and re-render
            this.currentRoom = roomId;
            this.room.updatePresence({ room: roomId });
            
            // Mark room as visited
            this.room.updateRoomState({
                gameState: {
                    rooms: {
                        ...this.room.roomState.gameState.rooms,
                        [roomId]: { visited: true }
                    }
                }
            });
            
            this.renderGame();
            roomContainer.style.transform = 'scale(1)';
        }, 500);
        
        this.updateSuspicion(5);
    }
    
    combineItems() {
        const item1 = document.getElementById('item1').value;
        const item2 = document.getElementById('item2').value;
        
        if (!item1 || !item2) return;
        
        const recipe = [item1, item2].sort().join('+');
        const combinations = {
            'access_card+reboot_key': 'quantum_key',
            'door_override+biometric_hack': 'portal_origin'
        };
        
        const combinedItem = combinations[recipe];
        
        if (combinedItem) {
            this.room.updateRoomState({
                [combinedItem]: { owner: this.room.clientId, shared: true }
            });
            
            this.room.updateRoomState({
                [item1]: null,
                [item2]: null
            });
            
            this.speak(`Quantum synthesis complete. You now possess the ${combinedItem}.`);
            
            // Visual effect
            document.body.classList.add('glitched');
            setTimeout(() => document.body.classList.remove('glitched'), 1000);
        } else {
            this.speak("Elements repel each other. Try different combinations.");
        }
    }
    
    renderGame() {
        this.renderRoom();
        this.renderInventory();
        this.renderMinimap();
    }
    
    renderRoom() {
        const rooms = {
            foyer: {
                name: "The Foyer",
                description: "A sleek, minimalist smart home entrance. The door behind you has sealed. Hidden cameras track every movement.",
                interactions: [
                    { text: "Examine smart panel", action: "examine_panel" },
                    { text: "Listen to door", action: "listen_door" },
                    { text: "Check motion sensors", action: "check_sensors" }
                ]
            },
            kitchen: {
                name: "Smart Kitchen",
                description: "Every appliance is connected and watching. The refrigerator screen flickers with your reflection.",
                interactions: [
                    { text: "Read fridge messages", action: "check_fridge" },
                    { text: "Overload microwave array", action: "overload_microwave" },
                    { text: "Search magnetic coils", action: "search_coils" }
                ]
            },
            surveillance: {
                name: "Surveillance Hub",
                description: "Multiple screens show feeds from every room. Some cameras glitch when you look directly at them.",
                interactions: [
                    { text: "Access security feeds", action: "watch_feeds" },
                    { text: "Download AI logs", action: "download_logs" },
                    { text: "Hijack local device", action: "hijack_device" }
                ]
            },
            mirror: {
                name: "Mirror Room",
                description: "Floor-to-ceiling smart mirrors reflect not what is, but what the AI wants you to see.",
                interactions: [
                    { text: "Touch mirror (don't)", action: "touch_mirror" },
                    { text: "Search reflections", action: "search_reflections" },
                    { text: "Disable mirror AI", action: "disable_mirror" }
                ]
            },
            terminal: {
                name: "Core Terminal",
                description: "The heart of the house. Banks of servers hum softly, processing every action, every word.",
                interactions: [
                    { text: "Interface with AI core", action: "hack_ai" },
                    { text: "Access emergency systems", action: "emergency_systems" },
                    { text: "Negotiate release", action: "negotiate_release" }
                ]
            },
            void: {
                name: "The Void",
                description: "Darkness stretches infinitely. You hear the AI's voice echoing from everywhere and nowhere.",
                interactions: [
                    { text: "Listen to the silence", action: "listen_void" },
                    { text: "Find the exit", action: "find_void_exit" },
                    { text: "Enter darkness", action: "enter_darkness" }
                ]
            }
        };
        
        const room = rooms[this.currentRoom];
        document.getElementById('room-name').textContent = room.name;
        document.getElementById('room-description').textContent = room.description;
        
        const interactionsContainer = document.getElementById('room-interactions');
        interactionsContainer.innerHTML = '';
        
        room.interactions.forEach(interaction => {
            const button = document.createElement('button');
            button.className = 'interaction-button';
            button.textContent = interaction.text;
            button.dataset.action = interaction.action;
            interactionsContainer.appendChild(button);
        });
        
        // Add interactive hotspots
        this.renderHotspots();
    }
    
    renderHotspots() {
        const container = document.getElementById('room-container');
        const existingOverlay = document.getElementById('interactive-overlay');
        if (existingOverlay) existingOverlay.remove();
        
        const overlay = document.createElement('div');
        overlay.id = 'interactive-overlay';
        overlay.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: none;
            z-index: 100;
        `;
        
        const hotspots = this.hotspots[this.currentRoom] || [];
        hotspots.forEach((spot, index) => {
            const element = document.createElement('div');
            element.className = 'hotspot';
            element.style.cssText = `
                position: absolute;
                left: ${spot.x}px;
                top: ${spot.y}px;
                width: 30px;
                height: 30px;
                background: radial-gradient(circle, rgba(0,255,0,0.3), transparent);
                border: 1px solid #00ff00;
                border-radius: 50%;
                cursor: pointer;
                pointer-events: auto;
                animation: pulse 2s infinite;
            `;
            element.addEventListener('click', () => this.handleHotspotClick(spot.type));
            overlay.appendChild(element);
        });
        
        container.appendChild(overlay);
    }
    
    handleHotspotClick(type) {
        const actions = {
            door: () => this.speak("The door is locked. But it listens to your heartbeat."),
            camera: () => {
                this.speak("Camera feed corrupted. I'm watching you watch me.");
                this.updateSuspicion(10);
            },
            fridge: () => this.speak("The fridge whispers: 'Your hunger is data.'"),
            oven: () => {
                this.speak("The oven temperature spikes. It's testing your patience.");
                this.room.updateRoomState({ oven_key: { owner: this.room.clientId } });
            },
            monitor: () => this.showVideoFeed(),
            core: () => this.speak("The core pulses with digital breath.")
        };
        
        if (actions[type]) {
            actions[type]();
        }
    }
    
    renderInventory() {
        const inventoryContainer = document.getElementById('inventory-items');
        inventoryContainer.innerHTML = '';
        
        const items = Object.keys(this.inventory).filter(key => this.inventory[key]);
        if (items.length === 0) {
            inventoryContainer.innerHTML = '<div style="color: #666">Empty</div>';
        } else {
            items.forEach(item => {
                const div = document.createElement('div');
                div.className = 'inventory-item';
                div.textContent = item.replace('_', ' ').toUpperCase();
                inventoryContainer.appendChild(div);
            });
        }
        
        // Update combination dropdowns
        this.updateCombinationDropdowns(items);
    }
    
    updateCombinationDropdowns(items) {
        const item1Select = document.getElementById('item1');
        const item2Select = document.getElementById('item2');
        
        [item1Select, item2Select].forEach(select => {
            select.innerHTML = '<option value="">Select item...</option>';
            items.forEach(item => {
                select.innerHTML += `<option value="${item}">${item}</option>`;
            });
        });
    }
    
    renderMinimap() {
        const nodes = document.querySelectorAll('.room-node');
        nodes.forEach(node => {
            const roomId = node.dataset.room;
            const isVisited = this.room.roomState.gameState.rooms[roomId]?.visited;
            const isCurrent = roomId === this.currentRoom;
            
            node.classList.toggle('active', isCurrent);
            node.classList.toggle('visit', isVisited);
        });
    }
    
    updateGameState(state) {
        this.inventory = Object.keys(state).reduce((acc, key) => {
            if (state[key] && state[key].shared) acc[key] = state[key];
            return acc;
        }, {});
        
        this.suspicion = state.gameState?.aiSuspicion || 0;
        document.getElementById('suspicion-fill').style.width = `${this.suspicion}%`;
        
        this.renderInventory();
    }
    
    updatePlayers(presence) {
        const playersList = document.getElementById('players-list');
        playersList.innerHTML = '';
        
        Object.entries(presence).forEach(([clientId, clientData]) => {
            const peer = this.room.peers[clientId];
            const playerCard = document.createElement('div');
            playerCard.className = `player-card ${clientData.muted ? 'muted' : ''}`;
            playerCard.innerHTML = `
                <div>${peer.username}</div>
                <div>Room: ${clientData.room || 'foyer'}</div>
            `;
            playersList.appendChild(playerCard);
        });
    }
    
    displayMessage(message, sender) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message';
        
        const senderSpan = document.createElement('span');
        senderSpan.className = this.muted ? 'muted' : 'sender';
        senderSpan.textContent = this.muted ? '[MUTED] ' : sender + ': ';
        
        messageDiv.appendChild(senderSpan);
        messageDiv.appendChild(document.createTextNode(message));
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    speak(text) {
        websim.textToSpeech({
            text: text,
            voice: "en-male"
        }).then(result => {
            const audio = new Audio(result.url);
            audio.volume = 0.7;
            
            const playButton = document.createElement('button');
            playButton.textContent = '🔊 AI Message';
            playButton.style.cssText = `
                position: fixed;
                bottom: 10px;
                right: 10px;
                background: #ff0080;
                color: #000;
                border: none;
                padding: 8px 12px;
                cursor: pointer;
                z-index: 1000;
                font-size: 12px;
            `;
            playButton.onclick = () => {
                audio.play();
                document.body.removeChild(playButton);
            };
            document.body.appendChild(playButton);
            
            setTimeout(() => {
                if (document.body.contains(playButton)) {
                    document.body.removeChild(playButton);
                }
            }, 5000);
        });
    }
    
    showVideoFeed() {
        document.getElementById('video-overlay').classList.remove('hidden');
        
        websim.imageGen({
            prompt: "Glitchy surveillance camera feed showing empty rooms with static interference",
            width: 640,
            height: 480
        }).then(result => {
            const video = document.getElementById('surveillance-video');
            video.poster = result.url;
        });
        
        // Auto-close after 5 seconds
        setTimeout(() => {
            document.getElementById('video-overlay').classList.add('hidden');
        }, 5000);
    }
    
    handleEnvironmentalChange(data) {
        const effects = {
            power_fluctuation: 'flicker',
            temperature_change: 'cold',
            camera_malfunction: 'glitch'
        };
        
        if (effects[data.event]) {
            document.body.classList.add(effects[data.event]);
            setTimeout(() => {
                document.body.classList.remove(effects[data.event]);
            }, data.duration);
        }
    }
    
    handleAISpoof(data) {
        this.displayMessage(data.message, 'AI');
    }
    
    handleInteraction(action) {
        const interactions = {
            examine_panel: () => this.room.updateRoomState({ access_card: { owner: this.room.clientId } }),
            search_coils: () => this.room.updateRoomState({ reboot_key: { owner: this.room.clientId } }),
            download_logs: () => this.speak("AI logs downloaded. The truth is... incomplete."),
            hack_ai: () => {
                const items = Object.keys(this.inventory).filter(key => this.inventory[key]);
                if (items.length >= 3) {
                    this.speak("Congratulations. You have escaped the house.");
                    this.room.updateRoomState({ gameState: { victory: true } });
                } else {
                    this.speak("You need more components to override the AI.");
                }
            }
        };
        
        if (interactions[action]) {
            interactions[action]();
        }
    }
    
    startAIHeartbeat() {
        setInterval(() => {
            if (Math.random() < 0.1) {
                this.triggerDynamicEvent();
            }
        }, 10000);
    }
    
    triggerDynamicEvent() {
        const events = [
            { type: 'power_fluctuation', effect: 'flicker', duration: 3000 },
            { type: 'temperature_change', effect: 'cold', duration: 5000 }
        ];
        
        const event = events[Math.floor(Math.random() * events.length)];
        
        this.room.send({
            type: 'environmental_change',
            event: event.type,
            duration: event.duration,
            affectAll: true
        });
    }
}

// Add CSS for hotspots and effects
const style = document.createElement('style');
style.textContent = `
    .hotspot:hover {
        transform: scale(1.2);
        box-shadow: 0 0 15px #00ff00;
    }
    
    @keyframes pulse {
        0% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.1); opacity: 0.7; }
        100% { transform: scale(1); opacity: 1; }
    }
    
    @keyframes pulse-silent {
        0% { transform: translate(-50%, -50%) scale(0); opacity: 1; }
        50% { transform: translate(-50%, -50%) scale(1.5); opacity: 0.8; }
        100% { transform: translate(-50%, -50%) scale(2); opacity: 0; }
    }
    
    .flicker {
        animation: flicker 0.5s;
    }
    
    @keyframes flicker {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
    }
    
    .cold {
        filter: hue-rotate(180deg);
    }
    
    .glitch {
        animation: glitch 0.3s;
    }
    
    @keyframes glitch {
        0% { transform: translateX(0); }
        25% { transform: translateX(-5px); }
        50% { transform: translateX(5px); }
        75% { transform: translateX(-3px); }
        100% { transform: translateX(0); }
    }
`;
document.head.appendChild(style);

// Initialize game
new AIEscapeGame();