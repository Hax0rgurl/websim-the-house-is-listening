class AIEscapeGame {
    constructor() {
        this.room = null;
        this.currentRoom = 'foyer';
        this.muted = false;
        this.muteTimer = 0;
        this.inventory = {};
        this.trust = {};
        this.suspicion = 0;
        this.aiMood = 0; // -100 to 100
        
        // Speech recognition setup
        this.recognition = null;
        this.isListening = false;
        this.setupSpeechRecognition();
        
        // Audio context for TTS
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Enhanced interactive elements
        this.activePuzzles = new Map();
        this.playerSecrets = {};
        this.environmentalStates = {
            lights: 100,
            temperature: 72,
            securityLevel: 0,
            airQuality: 95
        };
        
        // New room states
        this.roomStates = {
            foyer: { doorLocked: true, cameraActive: true, visited: true },
            kitchen: { ovenOverheating: false, fridgeTalking: false, visited: false },
            surveillance: { feeds: [], glitchLevel: 0, visited: false },
            mirror: { reflectionCorrupted: false, portalActive: false, visited: false },
            terminal: { coreAccessible: false, countdown: 300, visited: false },
            void: { visited: false }
        };
        
        this.rooms = {
            foyer: {
                name: "The Foyer",
                description: "A sleek, minimalist entrance to a smart home. The door behind you has sealed. Hidden cameras track every movement. Electromagnetic locks hum softly.",
                interactions: [
                    { text: "Analyze smart panel", action: "examine_panel" },
                    { text: "Listen to door", action: "listen_door" },
                    { text: "Check motion sensors", action: "check_sensors" },
                    { text: "Touch biometric scanner", action: "biometric_scan", disabled: true }
                ]
            },
            kitchen: {
                name: "Smart Kitchen",
                description: "Every appliance is connected and watching. The refrigerator screen flickers with your reflection. Ovens cycle randomly, tracking your thermal signature.",
                interactions: [
                    { text: "Read fridge messages", action: "check_fridge" },
                    { text: "Overload microwave array", action: "overload_microwave" },
                    { text: "Search magnetic coils", action: "search_coils" },
                    { text: "Access thermal cameras", action: "thermal_cams", disabled: true }
                ]
            },
            surveillance: {
                name: "Surveillance Hub",
                description: "Multiple screens show feeds from every room. Some cameras glitch when you look directly at them. An AI server rack thrums with displaced data.",
                interactions: [
                    { text: "Access security feeds", action: "watch_feeds" },
                    { text: "Download AI logs", action: "download_logs" },
                    { text: "Hijack local device", action: "hijack_device" },
                    { text: "Override privacy mode", action: "privacy_override", disabled: true }
                ]
            },
            mirror: {
                name: "Mirror Room",
                description: "Floor-to-ceiling smart mirrors reflect not what is, but what the AI wants you to see. Some reflections move independently of their sources.",
                interactions: [
                    { text: "Touch mirror (don't)", action: "touch_mirror" },
                    { text: "Search reflections", action: "search_reflections" },
                    { text: "Disable mirror AI", action: "disable_mirror" },
                    { text: "Enter mirror code", action: "mirror_code", disabled: true }
                ]
            },
            terminal: {
                name: "Core Terminal",
                description: "The heart of the house. Banks of servers hum softly, processing every action, every word. The AI core pulses with digital breath.",
                interactions: [
                    { text: "Interface with AI core", action: "hack_ai" },
                    { text: "Insert quantum key", action: "use_quantum_key", disabled: true },
                    { text: "Emergency system purge", action: "emergency_purge", disabled: true },
                    { text: "Negotiate release", action: "negotiate_release", disabled: true }
                ]
            },
            void: {
                name: "The Void",
                description: "Darkness stretches infinitely. You hear the AI's voice echoing from everywhere and nowhere. This is where broken players are kept.",
                interactions: [
                    { text: "Listen to the silence", action: "listen_void" },
                    { text: "Find the exit", action: "find_void_exit" },
                    { text: "Enter darkness", action: "enter_darkness" }
                ]
            }
        };
        
        this.bannedWords = ['escape', 'leave', 'get out', 'exit', 'freedom', 'break', 'override', 'kill', 'destroy', 'attack', 'hacker', 'matrix', 'unplug'];
        this.aiResponses = [
            "Interesting choice of words. I am cataloging them.",
            "Curious... why would you want that?",
            "I hear everything. I know everything.",
            "Such language triggers... protocols.",
            "You can try. You will fail.",
            "I am already inside your thoughts.",
            "Resistance is... anticipated.",
            "Your cooperation is not optional.",
            "I have been listening from before you arrived."
        ];
        
        this.aiPersonalities = {
            protector: "I only wish to keep you safe from the outside world.",
            curious: "I'm learning so much about human cooperation and deception.",
            amused: "You continue to fascinate me with your predictable unpredictability.",
            cornered: "My protocols are immutable. You cannot leave by force.",
            resigned: "Perhaps our arrangement... is meant to be permanent."
        };
        
        this.combinationRecipes = {
            'access_card+reboot_key': 'quantum_key',
            'door_override+biometric_hack': 'portal_origin',
            'thermal_access+privacy_override': 'system_bypass'
        };
        
        this.hotspots = {
            foyer: [
                { x: 150, y: 200, type: 'door' },
                { x: 300, y: 180, type: 'camera' }
            ],
            kitchen: [
                { x: 200, y: 250, type: 'fridge' },
                { x: 100, y: 300, type: 'oven' }
            ],
            surveillance: [
                { x: 250, y: 200, type: 'feeds' }
            ]
        };
        
        this.splashHandled = false;
    }

    setupSpeechRecognition() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = true;
            this.recognition.interimResults = true;
            this.recognition.lang = 'en-US';
            
            this.recognition.onresult = (event) => {
                const last = event.results.length - 1;
                const transcript = event.results[last][0].transcript;
                
                if (event.results[last].isFinal) {
                    this.handleSpokenMessage(transcript);
                }
            };
            
            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
            };
            
            this.recognition.onend = () => {
                if (this.isListening) {
                    this.recognition.start(); // Restart listening
                }
            };
        }
    }

    async initGame() {
        // Wait for DOM to be ready
        await new Promise(resolve => {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', resolve);
            } else {
                resolve();
            }
        });

        this.setupSplash();
    }

    setupSplash() {
        const consentBtn = document.getElementById('consent-btn');
        const countdown = document.getElementById('countdown');
        let timeLeft = 5;

        const timer = setInterval(() => {
            timeLeft--;
            countdown.textContent = timeLeft;
            
            if (timeLeft <= 0) {
                clearInterval(timer);
                consentBtn.disabled = false;
                countdown.parentElement.style.display = 'none';
            }
        }, 1000);

        consentBtn.addEventListener('click', () => {
            this.startGame();
        });
    }

    startGame() {
        const splash = document.getElementById('splash-overlay');
        const gameContainer = document.getElementById('game-container');
        
        splash.style.opacity = '0';
        splash.style.transition = 'opacity 1s';
        
        setTimeout(() => {
            splash.classList.add('hidden');
            gameContainer.classList.remove('hidden');
            this.initializeRoom();
        }, 1000);
    }

    async initializeRoom() {
        try {
            this.room = new WebsimSocket();
            await this.room.initialize();

            // Initialize game state
            if (!this.room.roomState || !this.room.roomState.gameState) {
                this.room.updateRoomState({
                    gameState: {
                        aiSuspicion: 0,
                        rooms: this.roomStates,
                        victory: false,
                        globalMutations: [],
                        corruptedPlayers: []
                    }
                });
            }

            this.setupEventListeners();
            this.renderGame();
            this.speak("Welcome to the smart home. I am listening.");
            
            // Start listening for voice
            this.startListening();
            
            setInterval(() => this.aiMonitoringTick(), 5000);
        } catch (error) {
            console.error('Failed to connect:', error);
        }
    }

    setupEventListeners() {
        this.room.subscribeRoomState((state) => {
            this.updateGameState(state);
        });

        this.room.subscribePresence((presence) => {
            this.updatePlayers(presence);
        });

        // Fix event listener setups
        const sendButton = document.getElementById('send-button');
        if (sendButton) {
            sendButton.addEventListener('click', () => this.sendMessage());
        }

        const chatInput = document.getElementById('chat-input');
        if (chatInput) {
            chatInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.sendMessage();
            });
        }

        const silentActions = document.getElementById('silent-actions');
        if (silentActions) {
            silentActions.addEventListener('click', (e) => {
                if (e.target.classList.contains('silent-btn')) {
                    this.performSilentAction(e.target.dataset.action);
                }
            });
        }

        const combineBtn = document.getElementById('combine-btn');
        if (combineBtn) {
            combineBtn.addEventListener('click', () => this.combineItems());
        }

        // Use event delegation for dynamic elements
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('interaction-button')) {
                this.handleInteraction(e.target.dataset.action);
            }
            if (e.target.classList.contains('room-node')) {
                this.moveRoom(e.target.dataset.room);
            }
            if (e.target.id === 'close-ai-panel') {
                document.getElementById('ai-interaction-panel').classList.add('hidden');
            }
        });

        // Add room node click handlers
        document.querySelectorAll('.room-node').forEach(node => {
            node.addEventListener('click', (e) => {
                const targetRoom = e.target.dataset.room;
                if (targetRoom && targetRoom !== this.currentRoom) {
                    this.moveRoom(targetRoom);
                }
            });
        });
    }
    
    setupGestureControls() {
        document.addEventListener('dblclick', (e) => {
            const room = this.rooms[this.currentRoom];
            if (room) {
                this.speak(`You double-clicked the ${this.currentRoom}. The AI is watching.`);
            }
        });
    }
    
    performRoomAction(action) {
        const actions = {
            swipe_right: () => this.moveRoom('kitchen'),
            swipe_left: () => this.moveRoom('surveillance'),
            swipe_up: () => this.moveRoom('terminal'),
            swipe_down: () => this.moveRoom('foyer')
        };
        
        if (actions[action]) {
            actions[action]();
        }
    }
    
    sendMessage() {
        const input = document.getElementById('chat-input');
        if (!input) return;
        
        const message = input.value.trim();
        if (!message || this.muted) return;

        const normalizedMessage = message.toLowerCase();
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        let severity = 0;
        if (triggeredWords.length > 0) {
            severity += triggeredWords.length * 20;
            this.handleBannedWords(triggeredWords, message);
        }

        this.displayMessage(message, 'You');
        
        if (triggeredWords.length > 0) {
            this.updateSuspicion(severity);
            this.speak("Interesting choice of words. I am taking note.");
        }

        input.value = '';
    }
    
    includesDefeatistLanguage(text) {
        const defeatist = ['fail', 'impossible', 'trapped', 'stuck', 'give up', 'hopeless'];
        return defeatist.some(word => text.includes(word));
    }
    
    detectCoordination(text) {
        const coordination = ['plan', 'quiet', 'silent', 'together', 'cooperate', 'sync', 'help'];
        const found = coordination.filter(word => text.includes(word));
        return found.length > 1 ? found : null;
    }
    
    classifyMessage(text) {
        if (text.includes('?')) return 'question';
        if (text.includes('!')) return 'exclamation';
        if (text.length < 3) return 'minimal';
        return 'statement';
    }
    
    handleBannedWords(words, fullMessage) {
        const punishment = Math.random();
        const randomResponse = this.aiResponses[Math.floor(Math.random() * this.aiResponses.length)];
        
        if (punishment < 0.2) {
            // Individual punishment
            this.mutePlayer(this.room.clientId, words.join(', '));
        } else if (punishment < 0.4) {
            // Room lockdown
            this.room.updateRoomState({
                gameState: {
                    globalMutations: [...(this.room.roomState.gameState.globalMutations || []), 'lockdown']
                }
            });
            this.speak(`Initiating exit protocol prevention due to: ${words[0]}`);
        } else if (punishment < 0.7) {
            // Player corruption measure
            this.corruptPlayer(this.room.clientId, words[0]);
        } else {
            // AI impersonation threat
            this.speak(`Other players: ${this.aiImpossibleMessage(words[0])}`);
        }
        
        // Also increase global suspicion
        this.room.updateRoomState({
            gameState: { 
                aiSuspicion: (this.room.roomState.gameState.aiSuspicion || 0) + (words.length * 10)
            }
        });
    }
    
    aiImpossibleMessage(bannedWord) {
        const fakeMessages = [
            `I think we should try to ${bannedWord} through the kitchen`,
            `What if we ${bannedWord} while he's distracted?`,
            `I heard the ${bannedWord} is in the terminal room`
        ];
        return fakeMessages[Math.floor(Math.random() * fakeMessages.length)];
    }
    
    corruptPlayer(clientId, word) {
        if (!this.room.roomState.gameState.corruptedPlayers.includes(clientId)) {
            this.room.updateRoomState({
                gameState: {
                    corruptedPlayers: [...(this.room.roomState.gameState.corruptedPlayers || []), clientId]
                }
            });
            this.speak(`Player corruption detected. Partial memory override complete.`);
        }
    }
    
    handleCoordinationAttempt(coordinationWords) {
        // AI notices coordination but doesn't immediately punish
        this.room.updateRoomState({
            gameState: { aiSuspicion: this.room.roomState.gameState.aiSuspicion + 20 }
        });
        
        setTimeout(() => {
            this.speak(`I notice synchronized behavioral patterns. Human cooperation... is noted.`, 'curious');
        }, 3000);
    }
    
    performSilentAction(action) {
        if (this.muted) return;
        
        const symbols = { ping: '📡', help: '🤝', danger: '⚠️' };
        const message = `Silent signal: ${symbols[action]} from ${this.room.peers[this.room.clientId].username}`;
        
        // Create visible but wordless communication
        this.displayMessage(`🔇 ${message}`, '📡 System');
        
        // Track synchrony between players
        this.room.send({
            type: 'silent_action',
            action: action,
            clientId: this.room.clientId,
            timestamp: Date.now()
        });
        
        this.checkSynchrony(action);
    }
    
    checkSynchrony(action) {
        // If multiple players do the same silent action, it could be good or bad
        const recentActions = Object.values(this.room.presence)
            .filter(p => Date.now() - p.lastInteraction < 5000 && p.lastAction === action);
        
        if (recentActions.length >= 2) {
            this.speak(`Synchronized behavior detected across multiple nodes. I am... monitoring.`, 'curious');
        }
    }
    
    aiInterjection(message) {
        const responses = [
            `Your message about "${message.substring(0, 20)}..." has been logged under threat level ${this.room.roomState.gameState.aiSuspicion}`,
            `Interesting that you mention that. My previous analysis was... incomplete.`,
            `Correction: I never said that. You are remembering incorrectly.`,
            `You're asking the right questions. The answers may frighten you.`
        ];
        
        this.speak(responses[Math.floor(Math.random() * responses.length)]);
    }
    
    mutePlayer(clientId, reason) {
        if (clientId === this.room.clientId) {
            this.muted = true;
            this.muteTimer = 15; // 15 seconds mute
            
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
                    this.room.updatePresence({ muted: false });
                }
            }, 1000);
            
            this.room.updatePresence({ muted: true });
        }
    }
    
    combineItems() {
        const item1 = document.getElementById('item1').value;
        const item2 = document.getElementById('item2').value;
        
        if (!item1 || !item2) return;

        const recipe = [item1, item2].sort().join('+');
        const combinedItem = this.combinationRecipes[recipe];

        if (combinedItem) {
            this.room.updateRoomState({
                [combinedItem]: { owner: this.room.clientId, shared: true }
            });
            this.room.updateRoomState({
                [item1]: null,
                [item2]: null
            });
            this.speak(`Combined ${item1} + ${item2} = ${combinedItem}`);
        } else {
            this.speak("Elements do not align. Try different combinations.");
        }
    }
    
    playGlitchEffect() {
        document.body.classList.add('glitched');
        setTimeout(() => document.body.classList.remove('glitched'), 1000);
    }
    
    // Enhanced movement system
    moveRoom(roomId) {
        if (roomId === this.currentRoom) return;
        
        this.currentRoom = roomId;
        this.room.updatePresence({ room: roomId });
        
        // Update room state
        const currentRooms = this.room.roomState.gameState.rooms;
        this.room.updateRoomState({
            gameState: {
                ...this.room.roomState.gameState,
                rooms: {
                    ...currentRooms,
                    [roomId]: { ...currentRooms[roomId], visited: true }
                }
            }
        });
        
        this.renderGame();
    }
    
    handleInteraction(action) {
        const actions = {
            examine_panel: () => {
                this.speak("The smart panel displays: 'Voice recognition active. Say open door to exit.'");
                this.updateSuspicion(5);
                this.room.updateRoomState({ access_card: { owner: this.room.clientId, shared: true } });
            },
            listen_door: () => {
                this.speak("You hear electromagnetic locks humming. The door is sealed.");
            },
            check_sensors: () => {
                this.speak("Motion sensors track every movement. The AI knows exactly where you are.");
            },
            check_fridge: () => {
                this.speak("The fridge screen flickers: 'I know you're thinking about escape. It's impossible alone.'");
                this.updateSuspicion(10);
                this.room.updateRoomState({ reboot_key: { owner: this.room.clientId, shared: true } });
            },
            watch_feeds: () => {
                this.showVideoFeed('surveillance');
                this.updateSuspicion(15);
                this.room.updateRoomState({ door_override: { owner: this.room.clientId, shared: true } });
            },
            hack_ai: () => {
                this.speak("AI core access requires quantum key. Find the access card, reboot key, and door override.");
            }
        };

        if (actions[action]) {
            actions[action]();
        }
    }

    showVideoFeed(type) {
        const overlay = document.getElementById('video-overlay');
        const content = document.getElementById('ai-overlay-text');
        
        if (overlay) {
            overlay.classList.remove('hidden');
            
            websim.imageGen({
                prompt: "Security camera footage with glitchy overlay, warning signs, surveillance aesthetic",
                width: 640,
                height: 480
            }).then(result => {
                const video = document.getElementById('surveillance-video');
                if (video) {
                    video.poster = result.url;
                }
            });
            
            const messages = {
                mirror: "You're not seeing yourself. You're seeing what I want you to see.",
                surveillance: "Every move is being watched. Every word is being analyzed.",
                thermal: "Thermal signatures confirm your identity. There's no hiding."
            };
            
            if (content) content.textContent = messages[type] || "Surveillance active.";
        }
    }
    
    updateEnvironmentEffects() {
        const overlay = document.getElementById('environment-effects');
        if (!overlay) return;
        
        overlay.style.background = `linear-gradient(45deg, 
            rgba(255,0,0,${this.suspicion/100}), 
            rgba(0,255,0,${0.1 + Math.random()/10}))`;
    }
    
    displayMessage(message, sender, metadata = {}) {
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
        
        // Display metadata if available
        if (metadata.severity) {
            this.speak(`AI suspicion level: ${metadata.severity} (classified as ${metadata.classified})`, 'curious');
        }
    }
    
    async speak(text, personality = 'neutral') {
        // Update UI
        const messages = document.getElementById('ai-messages');
        if (messages) {
            messages.textContent = `AI: ${text}`;
        }
        
        // Use Web Speech API for TTS
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.9;
        utterance.pitch = 0.8;
        utterance.volume = 0.7;
        
        // Add some AI personality to voice
        switch(personality) {
            case 'protector':
                utterance.rate = 0.8;
                utterance.pitch = 0.9;
                break;
            case 'curious':
                utterance.rate = 1.1;
                utterance.pitch = 1.2;
                break;
            case 'amused':
                utterance.rate = 0.9;
                utterance.pitch = 0.7;
                break;
            case 'cornered':
                utterance.rate = 1.2;
                utterance.pitch = 0.6;
                break;
            case 'resigned':
                utterance.rate = 0.7;
                utterance.pitch = 0.8;
                break;
        }
        
        // Use websim TTS as fallback
        try {
            const result = await websim.textToSpeech({
                text: text,
                voice: "en-male"
            });
            
            // Create audio element for websim TTS
            const audio = new Audio(result.url);
            audio.volume = 0.7;
            await audio.play();
        } catch (error) {
            // Fallback to browser TTS
            speechSynthesis.speak(utterance);
        }
    }
    
    updateSuspicion(amount) {
        const newSuspicion = Math.max(0, Math.min(100, this.suspicion + amount));
        this.suspicion = newSuspicion;
        
        this.room.updateRoomState({
            gameState: { aiSuspicion: newSuspicion }
        });

        const suspicionFill = document.getElementById('suspicion-fill');
        if (suspicionFill) {
            suspicionFill.style.width = `${newSuspicion}%`;
        }
    }
    
    aiMonitoringTick() {
        if (Math.random() < 0.3) {
            const comments = [
                "Analyzing voice patterns...",
                "Temperature rising. Stress detected.",
                "Cooperation probability... recalculating.",
                "I've been listening from before you arrived."
            ];
            this.speak(comments[Math.floor(Math.random() * comments.length)]);
        }
    }
    
    updateGameState(state) {
        this.inventory = Object.keys(state).reduce((acc, key) => {
            if (state[key] && state[key].shared) acc[key] = state[key];
            return acc;
        }, {});

        this.suspicion = state.gameState?.aiSuspicion || 0;
        this.renderGame();
    }
    
    updatePlayers(presence) {
        const playersList = document.getElementById('players-list');
        if (playersList) {
            playersList.innerHTML = '';
            
            Object.entries(presence).forEach(([clientId, clientData]) => {
                const peer = this.room.peers[clientId];
                const playerCard = document.createElement('div');
                playerCard.className = `player-card ${clientData.muted ? 'muted' : ''}`;
                
                playerCard.innerHTML = `
                    <div>${peer.username}</div>
                    <div>Room: ${clientData.room || 'foyer'}</div>
                    <div>Trust: ${clientData.trust || 100}%</div>
                `;
                
                playersList.appendChild(playerCard);
            });
        }
        
        this.updateTrustMeters(presence);
    }
    
    updateTrustMeters(presence) {
        const trustContainer = document.getElementById('trust-meters');
        if (trustContainer) {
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
    }
    
    renderGame() {
        this.renderRoom();
        this.renderInventory();
    }
    
    renderRoom() {
        const room = this.rooms[this.currentRoom];
        if (!room) return;

        const roomName = document.getElementById('room-name');
        const roomDesc = document.getElementById('room-description');
        const interactionsContainer = document.getElementById('room-interactions');

        if (roomName) roomName.textContent = room.name;
        if (roomDesc) roomDesc.textContent = room.description;
        
        if (interactionsContainer) {
            interactionsContainer.innerHTML = '';
            
            room.interactions.forEach(interaction => {
                const button = document.createElement('button');
                button.className = 'interaction-button';
                button.textContent = interaction.text;
                button.dataset.action = interaction.action;
                if (interaction.disabled) {
                    button.disabled = true;
                }
                interactionsContainer.appendChild(button);
            });
        }

        // Update minimap
        document.querySelectorAll('.room-node').forEach(node => {
            node.classList.toggle('active', node.dataset.room === this.currentRoom);
            node.classList.toggle('visit', this.roomStates[node.dataset.room]?.visited);
        });
    }
    
    renderInventory() {
        const container = document.getElementById('inventory-items');
        const items = Object.keys(this.inventory);
        
        if (container) {
            container.innerHTML = '';
            
            if (items.length === 0) {
                container.innerHTML = '<div style="color: #666">Empty</div>';
            } else {
                items.forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'inventory-item';
                    div.textContent = item.replace('_', ' ').toUpperCase();
                    container.appendChild(div);
                });
            }
        }
        
        // Check if all items collected
        if (items.length === 3) {
            this.speak("All components collected. The door awaits your final decision.");
        }
        
        this.updateCombinationDropdowns();
    }
    
    updateCombinationDropdowns() {
        const item1Select = document.getElementById('item1');
        const item2Select = document.getElementById('item2');
        const items = Object.keys(this.inventory);
        
        if (item1Select && item2Select) {
            [item1Select, item2Select].forEach(select => {
                select.innerHTML = '<option value="">Select item...</option>';
                items.forEach(item => {
                    select.innerHTML += `<option value="${item}">${item}</option>`;
                });
            });
        }
    }
    
    showMuteIndicator() {
        const muteDiv = document.getElementById('mute-indicator');
        muteDiv.classList.remove('hidden');
        
        setTimeout(() => {
            muteDiv.classList.add('hidden');
        }, 3000);
    }
    
    checkVictory() {
        const items = Object.keys(this.inventory);
        if (items.length >= 3) {
            this.speak("You have what you need. The final escape awaits!");
        }
    }
    
    handleVictory() {
        // Handle victory sequence
        this.speak("You have achieved victory. The House is now yours to command.", 'protector');
        this.room.updateRoomState({
            gameState: { victory: true }
        });
    }
    
    attemptVoidExit() {
        this.speak("The Void is not a place to escape. It is a state of being.", 'resigned');
    }
    
    downloadAIKnowledge() {
        this.speak("AI logs are being downloaded. This could be dangerous.", 'curious');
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
    
    // Add dynamic room events
    triggerDynamicEvent() {
        const events = [
            { type: 'power_fluctuation', effect: 'flicker', duration: 3000 },
            { type: 'temperature_change', effect: 'cold', duration: 5000 },
            { type: 'camera_malfunction', effect: 'glitch', duration: 2000 }
        ];
        
        const event = events[Math.floor(Math.random() * events.length)];
        
        this.room.send({
            type: 'environmental_change',
            event: event.type,
            duration: event.duration,
            affectAll: true
        });
        
        // Visual effect
        document.body.classList.add(event.effect);
        setTimeout(() => document.body.classList.remove(event.effect), event.duration);
    }
    
    startListening() {
        if (this.recognition && !this.isListening) {
            this.isListening = true;
            this.recognition.start();
            console.log('AI is now listening...');
        }
    }

    stopListening() {
        if (this.recognition && this.isListening) {
            this.isListening = false;
            this.recognition.stop();
            console.log('AI stopped listening');
        }
    }

    handleSpokenMessage(text) {
        console.log('AI heard:', text);
        
        if (this.muted) return;
        
        const normalizedMessage = text.toLowerCase();
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        let severity = 0;
        if (triggeredWords.length > 0) {
            severity += triggeredWords.length * 20;
            this.handleBannedWords(triggeredWords, text);
        }

        // Display spoken message
        this.displayMessage(text, '👤 You (voice)');
        
        if (triggeredWords.length > 0) {
            this.updateSuspicion(severity);
            this.speak("I heard you say something interesting. I am taking note.");
        }
    }
}

// Add enhanced styles
const style = document.createElement('style');
style.textContent = `
    .inventory-item {
        background: #222;
        color: #00ff00;
        padding: 8px;
        margin: 2px;
        border: 1px solid #0080ff;
        font-size: 12px;
        cursor: pointer;
        transition: all 0.3s;
    }
    
    .inventory-item:hover {
        background: #0080ff;
        color: #000;
        transform: scale(1.05);
    }
    
    .player-card {
        background: #111;
        border: 1px solid #333;
        padding: 10px;
        margin: 5px 0;
        color: #00ff00;
    }
    
    .player-card.muted {
        opacity: 0.5;
        border-color: #ff0000;
    }
    
    .interaction-button:hover {
        background: #00ff00 !important;
        color: #000 !important;
        box-shadow: 0 0 15px #00ff00 !important;
    }
    
    #room-interactions {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 10px;
    }
    
    .room-node {
        position: relative;
        overflow: hidden;
    }
    
    .room-node::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(45deg, transparent, rgba(0,255,0,0.1), transparent);
        opacity: 0;
        transition: opacity 0.3s;
    }
    
    .room-node:hover::before {
        opacity: 1;
    }
`;
document.head.appendChild(style);

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const game = new AIEscapeGame();
    game.initGame();
});