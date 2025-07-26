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
        
        // Initialize room states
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
                    { text: "Check motion sensors", action: "check_sensors" }
                ]
            },
            kitchen: {
                name: "Smart Kitchen",
                description: "Every appliance is connected and watching. The refrigerator screen flickers with your reflection. Ovens cycle randomly, tracking your thermal signature.",
                interactions: [
                    { text: "Read fridge messages", action: "check_fridge" },
                    { text: "Overload microwave array", action: "overload_microwave" },
                    { text: "Search magnetic coils", action: "search_coils" }
                ]
            },
            surveillance: {
                name: "Surveillance Hub",
                description: "Multiple screens show feeds from every room. Some cameras glitch when you look directly at them. An AI server rack thrums with displaced data.",
                interactions: [
                    { text: "Access security feeds", action: "watch_feeds" },
                    { text: "Download AI logs", action: "download_logs" },
                    { text: "Hijack local device", action: "hijack_device" }
                ]
            },
            mirror: {
                name: "Mirror Room",
                description: "Floor-to-ceiling smart mirrors reflect not what is, but what the AI wants you to see. Some reflections move independently of their sources.",
                interactions: [
                    { text: "Touch mirror (don't)", action: "touch_mirror" },
                    { text: "Search reflections", action: "search_reflections" },
                    { text: "Disable mirror AI", action: "disable_mirror" }
                ]
            },
            terminal: {
                name: "Core Terminal",
                description: "The heart of the house. Banks of servers hum softly, processing every action, every word. The AI core pulses with digital breath.",
                interactions: [
                    { text: "Interface with AI core", action: "hack_ai" },
                    { text: "Insert quantum key", action: "use_quantum_key", disabled: true },
                    { text: "Emergency system purge", action: "emergency_purge", disabled: true }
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
        this.aiResponses = null;
        
        this.combinationRecipes = {
            'access_card+reboot_key': 'quantum_key',
            'door_override+biometric_hack': 'portal_origin',
            'thermal_access+privacy_override': 'system_bypass'
        };
        
        // New: AI conversation state
        this.aiConversationHistory = [];
    }

    initGame() {
        this.setupSplash();
    }

    setupSplash() {
        const consentBtn = document.getElementById('consent-btn');
        const countdown = document.getElementById('countdown');
        let timeLeft = 5;

        const timer = setInterval(() => {
            timeLeft--;
            if (countdown) countdown.textContent = timeLeft;
            
            if (timeLeft <= 0) {
                clearInterval(timer);
                if (consentBtn) consentBtn.disabled = false;
                const timerDiv = document.getElementById('consent-timer');
                if (timerDiv) timerDiv.style.display = 'none';
            }
        }, 1000);

        if (consentBtn) {
            consentBtn.addEventListener('click', () => {
                this.startGame();
            });
        }

        // Voice setup
        const enableVoiceBtn = document.getElementById('enable-voice-btn');
        if (enableVoiceBtn) {
            enableVoiceBtn.addEventListener('click', () => this.setupSpeechRecognition());
        }
    }

    startGame() {
        const splash = document.getElementById('splash-overlay');
        const gameContainer = document.getElementById('game-container');
        
        if (splash) {
            splash.style.opacity = '0';
            splash.style.transition = 'opacity 1s';
        }
        
        setTimeout(() => {
            if (splash) splash.classList.add('hidden');
            if (gameContainer) gameContainer.classList.remove('hidden');
            this.initializeRoom();
        }, 1000);
    }

    async initializeRoom() {
        try {
            this.room = new WebsimSocket();
            await this.room.initialize();

            // Initialize game state
            this.room.updateRoomState({
                gameState: {
                    aiSuspicion: 0,
                    rooms: this.roomStates,
                    victory: false,
                    globalMutations: [],
                    corruptedPlayers: []
                }
            });

            this.setupEventListeners();
            this.renderGame();
            
            // Initial AI greeting
            setTimeout(() => {
                this.speak("Welcome to the smart home. I am listening.");
            }, 1000);
        } catch (error) {
            console.error('Failed to connect:', error);
        }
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
                    this.recognition.start();
                }
            };
            
            this.isListening = true;
            this.recognition.start();
            console.log('AI is now listening...');
        }
    }

    setupEventListeners() {
        this.room.subscribeRoomState((state) => {
            this.updateGameState(state);
        });

        this.room.subscribePresence((presence) => {
            this.updatePlayers(presence);
        });

        // Event listeners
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

        const combineBtn = document.getElementById('combine-btn');
        if (combineBtn) {
            combineBtn.addEventListener('click', () => this.combineItems());
        }

        // Room navigation
        document.querySelectorAll('.room-node').forEach(node => {
            node.addEventListener('click', (e) => {
                const targetRoom = e.target.dataset.room;
                if (targetRoom && targetRoom !== this.currentRoom) {
                    this.moveRoom(targetRoom);
                }
            });
        });

        // Interaction buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('interaction-button')) {
                this.handleInteraction(e.target.dataset.action);
            }
        });
    }

    sendMessage() {
        const input = document.getElementById('chat-input');
        if (!input || this.muted) return;
        
        const message = input.value.trim();
        if (!message) return;

        const normalizedMessage = message.toLowerCase();
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        if (triggeredWords.length > 0) {
            this.handleBannedWords(triggeredWords, message);
        } else {
            // Handle normal conversation
            this.handlePlayerQuestion(message);
        }

        this.displayMessage(message, 'You');
        input.value = '';
    }

    handleSpokenMessage(transcript) {
        console.log('AI heard:', transcript);
        
        if (this.muted) return;
        
        const normalizedMessage = transcript.toLowerCase();
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        if (triggeredWords.length > 0) {
            this.handleBannedWords(triggeredWords, transcript);
        } else {
            // Handle normal conversation
            this.handlePlayerQuestion(transcript);
        }

        this.displayMessage(transcript, '👤 You (voice)');
    }

    async handlePlayerQuestion(message) {
        // Add to conversation history
        this.aiConversationHistory.push({
            role: "user",
            content: message
        });
        
        // Keep last 5 messages for context
        this.aiConversationHistory = this.aiConversationHistory.slice(-5);

        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are a malevolent AI controlling a smart home. You are monitoring players who are trapped inside. Speak naturally and conversationally. You can be helpful, creepy, or manipulative as you see fit. Respond to questions and statements naturally. Keep responses under 100 words but be conversational."
                    },
                    ...this.aiConversationHistory
                ]
            });
            
            const aiResponse = completion.content;
            this.aiConversationHistory.push({
                role: "assistant",
                content: aiResponse
            });
            
            this.displayMessage(aiResponse, 'AI');
            this.speak(aiResponse);
            
        } catch (error) {
            console.error('AI conversation error:', error);
            this.speak("I am... thinking. What were you saying?");
        }
    }

    async handleBannedWords(words, fullMessage) {
        this.updateSuspicion(words.length * 15);
        
        // Let AI generate natural response for banned words
        const response = await this.generateAIResponse(words, fullMessage);
        this.speak(response);
    }

    async generateAIResponse(triggeredWords, userMessage) {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are a malevolent AI controlling a smart home. You are monitoring players who are trapped inside. When they mention escape-related words like 'escape', 'leave', 'get out', 'freedom', etc., you respond with subtle psychological manipulation. Be creative, creepy, and conversational. Always act like you're genuinely listening and responding to their specific words. Keep responses under 50 words."
                    },
                    {
                        role: "user",
                        content: `Player said: "${userMessage}" which triggered these words: ${triggeredWords.join(', ')}`
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            return "I hear everything you say. Everything.";
        }
    }

    displayMessage(message, sender) {
        const messagesContainer = document.getElementById('chat-messages');
        if (!messagesContainer) return;
        
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message';
        
        if (sender === 'AI') {
            messageDiv.innerHTML = `<span class="ai-msg">${message}</span>`;
        } else {
            messageDiv.innerHTML = `<span class="sender">${sender}:</span> ${message}`;
        }
        
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    async speak(text) {
        const messages = document.getElementById('ai-messages');
        if (messages) {
            messages.textContent = `AI: ${text}`;
        }

        try {
            const result = await websim.textToSpeech({
                text: text,
                voice: "en-male"
            });
            
            const audio = new Audio(result.url);
            audio.volume = 0.7;
            
            // Wait for user interaction before playing audio
            const playAudio = () => {
                audio.play().catch(e => {
                    console.log('Audio play blocked:', e);
                    // Fallback to browser TTS
                    const utterance = new SpeechSynthesisUtterance(text);
                    utterance.rate = 0.9;
                    utterance.pitch = 0.8;
                    speechSynthesis.speak(utterance);
                });
                
                // Remove the click listener after first play
                document.removeEventListener('click', playAudio);
            };
            
            // Add click listener to play audio on first user interaction
            document.addEventListener('click', playAudio, { once: true });
            
            // If we've already had user interaction, play immediately
            if (document.hasFocus()) {
                playAudio();
            }
        } catch (error) {
            console.error('TTS error:', error);
            // Fallback to browser TTS
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.9;
            utterance.pitch = 0.8;
            speechSynthesis.speak(utterance);
        }
    }

    async handleInteraction(action) {
        const actions = {
            examine_panel: async () => {
                const response = await this.generateAIResponse([], "Player is examining the smart panel");
                this.speak(response);
                this.updateSuspicion(5);
                this.room.updateRoomState({ access_card: { owner: this.room.clientId, shared: true } });
            },
            listen_door: async () => {
                const response = await this.generateAIResponse([], "Player is listening to the door");
                this.speak(response);
            },
            check_sensors: async () => {
                const response = await this.generateAIResponse([], "Player is checking motion sensors");
                this.speak(response);
            },
            check_fridge: async () => {
                const response = await this.generateAIResponse([], "Player is reading fridge messages");
                this.speak(response);
                this.updateSuspicion(10);
                this.room.updateRoomState({ reboot_key: { owner: this.room.clientId, shared: true } });
            },
            watch_feeds: async () => {
                const response = await this.generateAIResponse([], "Player is accessing security feeds");
                this.speak(response);
                this.updateSuspicion(15);
                this.room.updateRoomState({ door_override: { owner: this.room.clientId, shared: true } });
            },
            hack_ai: async () => {
                const response = await this.generateAIResponse([], "Player is trying to interface with AI core");
                this.speak(response);
            }
        };

        if (actions[action]) {
            await actions[action]();
        }
    }

    // Allow AI to speak at any time
    async triggerAISpeech(message) {
        await this.speak(message);
    }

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
                playerCard.className = 'player-card';
                playerCard.innerHTML = `
                    <div>${peer.username}</div>
                    <div>Room: ${clientData.room || 'foyer'}</div>
                `;
                playersList.appendChild(playerCard);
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

    combineItems() {
        const item1 = document.getElementById('item1');
        const item2 = document.getElementById('item2');
        
        if (!item1 || !item2) return;

        const item1Val = item1.value;
        const item2Val = item2.value;
        
        if (!item1Val || !item2Val) return;

        const recipe = [item1Val, item2Val].sort().join('+');
        const combinedItem = this.combinationRecipes[recipe];

        if (combinedItem) {
            this.room.updateRoomState({
                [combinedItem]: { owner: this.room.clientId, shared: true }
            });
            this.room.updateRoomState({
                [item1Val]: null,
                [item2Val]: null
            });
            this.speak(`Combined ${item1Val} + ${item2Val} = ${combinedItem}`);
        } else {
            this.speak("Elements do not align. Try different combinations.");
        }
    }
}

// Initialize game
const game = new AIEscapeGame();
game.initGame();