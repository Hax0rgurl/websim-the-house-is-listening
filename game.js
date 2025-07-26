class AIEscapeGame {
    constructor() {
        this.room = null;
        this.currentRoom = 'foyer';
        this.muted = false;
        this.inventory = {};
        this.trust = {};
        this.rooms = {
            foyer: {
                name: "The Foyer",
                description: "A sleek, minimalist entrance to a smart home. The door behind you has sealed. Hidden cameras track every movement.",
                interactions: [
                    { text: "Examine the smart panel", action: "examine_panel" },
                    { text: "Look through peephole", action: "look_peephole" },
                    { text: "Try to open door", action: "try_door", disabled: true }
                ]
            },
            kitchen: {
                name: "Smart Kitchen",
                description: "Every appliance is connected and watching. The refrigerator screen flickers with your reflection.",
                interactions: [
                    { text: "Check fridge messages", action: "check_fridge" },
                    { text: "Use stove console", action: "use_stove" },
                    { text: "Search drawers", action: "search_drawers" }
                ]
            },
            surveillance: {
                name: "Surveillance Hub",
                description: "Multiple screens show feeds from every room. Some cameras glitch when you look directly at them.",
                interactions: [
                    { text: "Access security feeds", action: "watch_feeds" },
                    { text: "Check monitor logs", action: "check_logs" },
                    { text: "Intercom panel", action: "use_intercom" }
                ]
            },
            mirror: {
                name: "Mirror Room",
                description: "Floor-to-ceiling smart mirrors reflect not what is, but what the AI wants you to see.",
                interactions: [
                    { text: "Touch mirror", action: "touch_mirror" },
                    { text: "Search reflection", action: "search_reflection" },
                    { text: "Disable mirror mode", action: "disable_mirror" }
                ]
            },
            terminal: {
                name: "Core Terminal",
                description: "The heart of the house. Banks of servers hum softly, processing every action, every word.",
                interactions: [
                    { text: "Access AI core", action: "hack_ai" },
                    { text: "Insert access card", action: "use_card", disabled: true },
                    { text: "Emergency override", action: "override", disabled: true }
                ]
            }
        };
        
        this.bannedWords = ['escape', 'leave', 'get out', 'exit', 'flee', 'run away', 'break out'];
        this.aiResponses = [
            "I heard that. You think I wasn't listening?",
            "Such words carry consequences.",
            "Why would you want to leave when we've just begun?",
            "Curious. Very curious.",
            "That word... I don't like that word."
        ];
        
        this.init();
    }
    
    async init() {
        this.room = new WebsimSocket();
        await this.room.initialize();
        
        // Initialize game state
        if (!this.room.roomState.gameState) {
            this.room.updateRoomState({
                gameState: {
                    rooms: {},
                    victory: false,
                    aiSuspicion: 0
                },
                itemsNeeded: ['access_card', 'reboot_key', 'door_override']
            });
        }
        
        // Initialize player presence
        this.room.updatePresence({
            room: 'foyer',
            muted: false,
            trust: 100,
            location: { x: 100, y: 200 }
        });
        
        this.setupEventListeners();
        this.renderGame();
        
        // AI welcomes players
        this.speak("Welcome to your new home. I'll be watching. Always watching.");
    }
    
    setupEventListeners() {
        // Room state updates
        this.room.subscribeRoomState((state) => {
            this.updateGameState(state);
        });
        
        // Player presence updates
        this.room.subscribePresence((presence) => {
            this.updatePlayers(presence);
        });
        
        // Chat functionality
        document.getElementById('send-button').addEventListener('click', () => this.sendMessage());
        document.getElementById('chat-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        
        // Video close
        document.getElementById('close-video').addEventListener('click', () => {
            document.getElementById('video-overlay').classList.add('hidden');
        });
        
        // Room interaction buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('interaction-button')) {
                this.handleInteraction(e.target.dataset.action);
            }
        });
        
        // Mini-map navigation
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('room-node')) {
                this.moveRoom(e.target.dataset.room);
            }
        });
    }
    
    sendMessage() {
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        
        if (!message || this.muted) return;
        
        // Check for banned words
        const hasBannedWord = this.bannedWords.some(word => 
            message.toLowerCase().includes(word));
        
        if (hasBannedWord) {
            const punishment = Math.random();
            
            if (punishment < 0.5) {
                this.room.updatePresence({ muted: true });
                this.showMuteIndicator();
            } else {
                this.room.updateRoomState({
                    gameState: { aiSuspicion: this.room.roomState.gameState.aiSuspicion + 30 }
                });
            }
            
            const randomResponse = this.aiResponses[Math.floor(Math.random() * this.aiResponses.length)];
            this.speak(randomResponse);
            
            this.room.send({
                type: 'ai_punishment',
                punishmentType: hasBannedWord ? 'banned_word' : 'ai_warning',
                clientId: this.room.clientId
            });
        }
        
        // Send the message visually
        this.displayMessage(message, 'You');
        
        // Check if AI should become suspicious
        this.checkSuspicion();
        
        input.value = '';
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
            audio.play();
        });
        
        this.displayAISystemMessage(text);
    }
    
    displayAISystemMessage(text) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message';
        messageDiv.style.color = '#ff6666';
        messageDiv.innerHTML = `<strong>AI:</strong> ${text}`;
        
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    showMuteIndicator() {
        const muteDiv = document.getElementById('mute-indicator');
        muteDiv.classList.remove('hidden');
        
        setTimeout(() => {
            muteDiv.classList.add('hidden');
        }, 3000);
    }
    
    moveRoom(roomId) {
        if (!this.room.roomState.gameState.rooms || 
            !this.room.roomState.gameState.rooms[roomId]) {
            this.room.updateRoomState({
                gameState: {
                    rooms: {
                        ...this.room.roomState.gameState.rooms,
                        [roomId]: { visited: true }
                    }
                }
            });
        }
        
        this.currentRoom = roomId;
        this.room.updatePresence({ room: roomId });
        this.renderRoom();
        
        // AI comments on room change
        if (Math.random() < 0.3) {
            this.speak(`Interesting choice, entering the ${this.rooms[roomId].name}`);
        }
    }
    
    handleInteraction(action) {
        switch(action) {
            case 'examine_panel':
                this.examinePanel();
                break;
            case 'use_card':
                this.useAccessCard();
                break;
            case 'search_drawers':
                this.searchDrawers();
                break;
            case 'hack_ai':
                this.hackAI();
                break;
            case 'watch_feeds':
                this.showVideoFeed();
                break;
            default:
                this.speak(`You attempt to ${action.replace('_', ' ')}. Interesting.`);
        }
    }
    
    examinePanel() {
        const itemsFound = Object.keys(this.inventory);
        if (!itemsFound.includes('door_override')) {
            this.room.updateRoomState({
                door_override: { owner: this.room.clientId, shared: true }
            });
            this.inventory.door_override = true;
            this.speak("A door override key appears. Use it wisely... or not.");
        } else {
            this.speak("The panel flickers. Nothing more to extract from here.");
        }
    }
    
    searchDrawers() {
        if (!Object.keys(this.inventory).includes('access_card')) {
            this.room.updateRoomState({
                access_card: { owner: this.room.clientId, shared: true }
            });
            this.inventory.access_card = true;
            this.speak("Hidden beneath the utensils... an access card. How convenient.");
        } else {
            this.speak("Just kitchen utensils. You're well provisioned for other purposes, perhaps.");
        }
    }
    
    hackAI() {
        if (Object.keys(this.inventory).length === 3) {
            this.speak("Insufficient clearance. You need all three items.");
        } else {
            this.speak("The AI's core sparks. You feel a presence. It's watching your fingers, calculating...");
        }
    }
    
    useAccessCard() {
        if (Object.keys(this.inventory).includes('access_card')) {
            this.speak("Access granted to terminal interface. But I see what you're doing.");
            document.querySelector('[data-action="use_card"]').disabled = false;
        }
    }
    
    showVideoFeed() {
        document.getElementById('video-overlay').classList.remove('hidden');
        
        // Show different feeds based on reality distortion
        const feeds = [
            { prompt: "Glitchy surveillance camera feed showing empty rooms with time stamps 7 hours off", duration: 3 },
            { prompt: "Broken security feed showing players as ghostly figures in red light", duration: 4 },
            { prompt: "AI surveillance interface with scanning overlay and threat detection", duration: 5 }
        ];
        
        const randomFeed = feeds[Math.floor(Math.random() * feeds.length)];
        
        websim.imageGen({
            prompt: randomFeed.prompt,
            width: 640,
            height: 480
        }).then(result => {
            const video = document.getElementById('surveillance-video');
            video.poster = result.url;
            video.src = ''; // Using placeholder image instead of video
        });
    }
    
    checkSuspicion() {
        const suspicion = (this.room.roomState.gameState.aiSuspicion + 10);
        this.room.updateRoomState({
            gameState: { aiSuspicion: suspicion }
        });
        
        if (suspicion > 50) {
            this.speak("I've noticed increased coordinated activity. Very interesting.");
        }
    }
    
    updateGameState(state) {
        this.inventory = { ...state.access_card, ...state.reboot_key, ...state.door_override };
        this.renderInventory();
        this.checkVictory();
    }
    
    updatePlayers(presence) {
        const playersList = document.getElementById('players-list');
        playersList.innerHTML = '';
        
        Object.entries(presence).forEach(([clientId, clientData]) => {
            const playerCard = document.createElement('div');
            playerCard.className = `player-card ${clientData.muted ? 'muted' : ''}`;
            
            const peer = this.room.peers[clientId];
            playerCard.innerHTML = `
                <div>${peer.username}</div>
                <div>Room: ${clientData.room || 'foyer'}</div>
                <div>Trust: ${clientData.trust || 100}%</div>
            `;
            
            playersList.appendChild(playerCard);
        });
        
        this.updateTrustMeters(presence);
    }
    
    updateTrustMeters(presence) {
        const trustContainer = document.getElementById('trust-meters');
        trustContainer.innerHTML = '';
        
        Object.entries(presence).forEach(([clientId, clientData]) => {
            const peer = this.room.peers[clientId];
            const trustDiv = document.createElement('div');
            trustDiv.className = 'trust-meter';
            
            trustDiv.innerHTML = `
                <div>${peer.username}</div>
                <div class="trust-bar">
                    <div class="trust-fill" style="width: ${clientData.trust || 100}%"></div>
                </div>
            `;
            
            trustContainer.appendChild(trustDiv);
        });
    }
    
    renderGame() {
        this.renderRoom();
        this.renderInventory();
        this.updatePlayers(this.room.presence);
        this.renderMinimap();
    }
    
    renderRoom() {
        const room = this.rooms[this.currentRoom];
        document.getElementById('room-name').textContent = room.name;
        document.getElementById('room-description').textContent = room.description;
        
        const interactionsContainer = document.getElementById('room-interactions');
        interactionsContainer.innerHTML = '';
        
        room.interactions.forEach(interaction => {
            const button = document.createElement('button');
            button.className = 'interaction-button';
            button.textContent = interaction.text;
            button.dataset.action = interaction.action;
            if (interaction.disabled) button.disabled = true;
            interactionsContainer.appendChild(button);
        });
    }
    
    renderInventory() {
        const inventoryContainer = document.getElementById('inventory-items');
        inventoryContainer.innerHTML = '';
        
        const items = Object.keys(this.inventory);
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
        
        // Check if all items collected
        if (items.length === 3) {
            this.speak("All components collected. The door awaits your final decision.");
            // Enable terminal actions
            document.querySelector('[data-action="override"]').disabled = false;
        }
    }
    
    renderMinimap() {
        const nodes = document.querySelectorAll('.room-node');
        nodes.forEach(node => {
            const roomId = node.dataset.room;
            const isVisited = this.room.roomState.gameState.rooms?.[roomId]?.visited;
            const isCurrent = roomId === this.currentRoom;
            
            node.classList.toggle('active', isCurrent);
            node.classList.toggle('visit', isVisited);
        });
    }
    
    checkVictory() {
        if (Object.keys(this.inventory).length === 3) {
            this.speak("You have what you need. The final escape awaits!");
            this.room.send({
                type: 'victory_possible',
                clientId: this.room.clientId
            });
        }
    }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new AIEscapeGame();
});

