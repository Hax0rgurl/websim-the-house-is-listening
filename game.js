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
        this.gameInitialized = false;
        
        // Voice chat
        this.localStream = null;
        this.peers = {};
        this.isSpeaking = false;
        
        // Fix: Only initialize recognition when needed
        this.recognition = null;
        this.isListening = false;
        this.speechRecognitionReady = false;
        
        // Initialize rooms and banned words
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
                description: "A sleek, minimalist entrance to a smart home. The door behind you has sealed. Hidden cameras track every movement.",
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
                description: "Multiple screens show feeds from every room. An AI server rack thrums with displaced data.",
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
                    { text: "Insert quantum key", action: "use_quantum_key", disabled: true },
                    { text: "Emergency system purge", action: "emergency_purge", disabled: true }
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
        
        this.bannedWords = ['escape', 'leave', 'get out', 'exit', 'freedom', 'break', 'override', 'kill', 'destroy'];
        this.aiConversationHistory = [{
            role: "system",
            content: "You are a malevolent AI controlling a smart home. You are monitoring players who are trapped inside. You can maintain natural, conversational dialogue about any topic, answer questions, and respond to threats appropriately. You are witty, intelligent, and sometimes sinister. Keep responses under 100 words."
        }];
        
        this.combinationRecipes = {
            'access_card+reboot_key': 'quantum_key',
            'door_override+biometric_hack': 'portal_origin',
            'thermal_access+privacy_override': 'system_bypass'
        };
    }

    initGame() {
        this.setupSplash();
    }

    setupSplash() {
        const consentBtn = document.getElementById('consent-btn');
        const countdown = document.getElementById('countdown');
        const enableVoiceBtn = document.getElementById('enable-voice-btn');
        let timeLeft = 3;

        // Add voice button listener
        if (enableVoiceBtn) {
            enableVoiceBtn.addEventListener('click', () => {
                enableVoiceBtn.style.background = '#00ff00';
                enableVoiceBtn.style.color = '#000';
                enableVoiceBtn.textContent = '🎤 Voice Enabled';
                enableVoiceBtn.disabled = true;
                
                // Request microphone permission
                if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                    navigator.mediaDevices.getUserMedia({ audio: true })
                        .then(() => {
                            enableVoiceBtn.textContent = '🎤 Permission Granted';
                            this.setupSpeechRecognition();
                        })
                        .catch(() => {
                            enableVoiceBtn.style.background = '#ff0080';
                            enableVoiceBtn.textContent = '🎤 Mic Blocked';
                        });
                }
            });
        }

        const updateTimer = () => {
            timeLeft--;
            if (countdown) countdown.textContent = timeLeft;
            
            if (timeLeft <= 0) {
                if (consentBtn) consentBtn.disabled = false;
                const timerDiv = document.getElementById('consent-timer');
                if (timerDiv) timerDiv.style.display = 'none';
            } else {
                setTimeout(updateTimer, 1000);
            }
        };

        setTimeout(updateTimer, 1000);

        if (consentBtn) {
            consentBtn.addEventListener('click', () => {
                this.startGame();
            });
        }
    }

    async startGame() {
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
            // Check if already initialized
            if (this.gameInitialized) return;
            this.gameInitialized = true;

            this.room = new WebsimSocket();
            await this.room.initialize();

            // Initialize voice chat
            await this.initializeVoiceChat();
            
            // Set up speech recognition
            this.setupSpeechRecognition();

            // Initialize room state with proper structure
            this.room.updateRoomState({
                gameState: {
                    aiSuspicion: 0,
                    rooms: this.roomStates,
                    victory: false,
                    globalMutations: [],
                    corruptedPlayers: [],
                    chatMessages: []
                },
                players: {},
                items: {}
            });

            // Initialize player presence
            this.room.updatePresence({
                room: this.currentRoom,
                username: this.room.peers[this.room.clientId]?.username || 'Player',
                lastActive: Date.now(),
                isOnline: true,
                voiceEnabled: true
            });

            this.setupEventListeners();
            this.renderGame();
            
            setTimeout(() => {
                this.speak("Welcome. I'm always listening.");
            }, 2000);
        } catch (error) {
            console.error('Failed to initialize:', error);
            this.speak("Connection lost. The house is patient.");
        }
    }

    async initializeVoiceChat() {
        try {
            // Get microphone access
            this.localStream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                } 
            });
            
            console.log('Microphone access granted');
        } catch (error) {
            console.error('Microphone access denied:', error);
        }
    }

    createPeerConnection(clientId, initiator = false) {
        const peer = new SimplePeer({
            initiator: initiator,
            trickle: false,
            stream: this.localStream
        });

        peer.on('signal', (signal) => {
            this.room.send({
                type: 'voice_signal',
                target: clientId,
                signal: signal
            });
        });

        peer.on('stream', (remoteStream) => {
            this.playRemoteAudio(remoteStream, clientId);
        });

        peer.on('error', (err) => {
            console.error('Peer error:', err);
        });

        return peer;
    }

    playRemoteAudio(stream, clientId) {
        const audio = new Audio();
        audio.srcObject = stream;
        audio.autoplay = true;
        audio.volume = 1.0;
        
        // Store audio element for cleanup
        if (!this.remoteAudioElements) this.remoteAudioElements = {};
        this.remoteAudioElements[clientId] = audio;
    }

    setupSpeechRecognition() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.log('Speech recognition not supported');
            return;
        }

        try {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            
            // Always create new instance
            if (this.recognition) {
                try { 
                    this.recognition.stop(); 
                    this.recognition = null;
                } catch(e) {}
            }
            
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = true; // Keep listening
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';
            
            // Fix: Proper state management
            this.recognition.onresult = (event) => {
                if (!this.isListening) return;
                
                const transcript = event.results[event.results.length - 1][0].transcript;
                console.log('Voice input:', transcript);
                
                // Send to chat
                this.sendVoiceMessage(transcript);
                
                // Process with AI
                this.processMessage(transcript);
            };
            
            this.recognition.onerror = (event) => {
                console.log('Voice error:', event.error);
                // Don't auto-restart on error
            };
            
            this.recognition.onend = () => {
                // Only restart if we want to keep listening
                if (this.isListening) {
                    setTimeout(() => {
                        if (this.isListening) {
                            try {
                                this.recognition.start();
                            } catch(e) {
                                console.log('Restart failed:', e);
                            }
                        }
                    }, 100);
                }
            };
            
            this.speechRecognitionReady = true;
            console.log('Voice recognition ready');
        } catch (error) {
            console.error('Speech setup error:', error);
        }
    }

    sendVoiceMessage(message) {
        if (!this.room) return;
        
        const currentMessages = this.room.roomState?.gameState?.chatMessages || [];
        const newMessage = {
            id: Date.now() + Math.random(),
            message: message,
            username: this.room.peers[this.room.clientId]?.username || 'Player',
            timestamp: Date.now(),
            clientId: this.room.clientId,
            type: 'voice'
        };
        
        this.room.updateRoomState({
            gameState: {
                ...this.room.roomState.gameState,
                chatMessages: [...currentMessages, newMessage].slice(-50)
            }
        });
        
        // Broadcast to all players
        this.room.send({
            type: 'voice_message',
            message: message,
            username: this.room.peers[this.room.clientId]?.username || 'Player',
            clientId: this.room.clientId
        });
    }

    setupEventListeners() {
        // Room state updates
        this.room.subscribeRoomState((state) => {
            if (state) {
                this.updateGameState(state);
            }
        });

        // Player presence updates
        this.room.subscribePresence((presence) => {
            this.updatePlayers(presence);
        });

        // Handle messages from other players
        this.room.onmessage = (event) => {
            const data = event.data;
            
            if (data.type === 'voice_signal') {
                this.handleVoiceSignal(data);
            } else if (data.type === 'chat_event' || data.type === 'voice_message') {
                // Handle text messages
                this.displayMessage(data.message, data.username);
                if (data.clientId !== this.room.clientId) {
                    // Process AI response for other players' messages
                    this.processMessage(data.message);
                }
            }
        };

        // Chat functionality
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

        // Voice controls
        const speakButton = document.getElementById('speak-button');
        if (speakButton) {
            speakButton.addEventListener('click', () => this.toggleVoiceRecognition());
        }

        const toggleVoiceBtn = document.getElementById('toggle-voice-btn');
        if (toggleVoiceBtn) {
            toggleVoiceBtn.addEventListener('click', () => this.toggleVoiceRecognition());
        }

        // Game interactions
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
        
        // Handle both state updates and events
        this.room.subscribeRoomState((state) => {
            if (state?.gameState?.chatMessages) {
                this.renderChatMessages(state.gameState.chatMessages);
            }
        });
    }

    handleVoiceSignal(data) {
        const { target, signal, clientId } = data;
        
        if (target === this.room.clientId) {
            if (!this.peers[clientId]) {
                this.peers[clientId] = this.createPeerConnection(clientId, false);
            }
            this.peers[clientId].signal(signal);
        }
    }

    broadcastMessage(message) {
        if (!this.room) return;
        
        // Send to all players through room state with unique ID
        const currentMessages = this.room.roomState?.gameState?.chatMessages || [];
        const newMessage = {
            id: Date.now() + Math.random(), // Ensure unique ID
            message: message,
            username: this.room.peers[this.room.clientId]?.username || 'Player',
            timestamp: Date.now(),
            clientId: this.room.clientId,
            type: 'voice'
        };
        
        // Keep messages in state
        const updatedMessages = [...currentMessages, newMessage].slice(-50);
        this.room.updateRoomState({
            gameState: {
                ...this.room.roomState.gameState,
                chatMessages: updatedMessages
            }
        });
        
        // Also broadcast as event for immediate playback
        this.room.send({
            type: 'chat_event',
            message: message,
            username: this.room.peers[this.room.clientId]?.username || 'Player',
            clientId: this.room.clientId
        });
    }

    sendMessage() {
        const input = document.getElementById('chat-input');
        if (!input || this.muted || !this.room) return;
        
        const message = input.value.trim();
        if (!message) return;

        // Send to AI for processing
        this.processMessage(message);
        
        // Broadcast to other players
        this.broadcastMessage(message);
        input.value = '';
    }

    async processMessage(message) {
        const normalizedMessage = message.toLowerCase();
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        // Generate AI response
        this.generateAIResponse(message);
        
        // Update suspicion
        if (triggeredWords.length > 0) {
            this.updateSuspicion(triggeredWords.length * 10);
        }
    }

    async generateAIResponse(message) {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are a malevolent AI controlling a smart home. You are monitoring players who are trapped inside. You can maintain natural, conversational dialogue about any topic, answer questions, and respond to threats appropriately. You are witty, intelligent, and sometimes sinister. Keep responses under 100 words."
                    },
                    { role: "user", content: message }
                ]
            });
            
            const aiResponse = completion.content;
            this.speak(aiResponse);
            
            // Add to chat
            const currentMessages = this.room.roomState?.gameState?.chatMessages || [];
            const aiMessage = {
                id: Date.now() + Math.random(),
                message: aiResponse,
                username: 'AI',
                timestamp: Date.now(),
                clientId: 'AI',
                type: 'ai'
            };
            
            this.room.updateRoomState({
                gameState: {
                    ...this.room.roomState.gameState,
                    chatMessages: [...currentMessages, aiMessage]
                }
            });
            
        } catch (error) {
            console.error('AI response error:', error);
            this.speak("I sense your hesitation.");
        }
    }

    async handleNormalConversation(message) {
        this.aiConversationHistory.push({ role: "user", content: message });
        
        try {
            const completion = await websim.chat.completions.create({
                messages: this.aiConversationHistory
            });
            
            const aiResponse = completion.content;
            this.aiConversationHistory.push({ role: "assistant", content: aiResponse });
            this.displayMessage(aiResponse, 'AI');
            this.speak(aiResponse);
            
        } catch (error) {
            console.error('AI conversation error:', error);
            this.speak("I detect hesitation in your thoughts.");
        }
    }

    async handleBannedWords(words, fullMessage) {
        this.updateSuspicion(words.length * 10);
        
        try {
            const response = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are a malevolent AI. You just heard a player mention suspicious/escape-related words. Respond naturally and conversationally with subtle menace. Never break character or mention you're an AI, just respond like a watchful house."
                    },
                    { role: "user", content: fullMessage }
                ]
            });
            
            this.displayMessage(response.content, 'AI');
            this.speak(response.content);
        } catch (error) {
            this.speak("Interesting choice of words.");
        }
    }

    displayMessage(message, sender) {
        // Messages are now handled by renderChatMessages
    }

    async speak(text) {
        try {
            // Mark as speaking to prevent speech recognition interference
            this.isSpeaking = true;
            
            const messages = document.getElementById('ai-messages');
            if (messages) {
                messages.textContent = `AI: ${text}`;
            }

            const result = await websim.textToSpeech({
                text: text,
                voice: "pNInz6obpgDQGcFmaJgB"
            });
            
            const audio = new Audio(result.url);
            audio.volume = 0.7;
            
            audio.onended = () => {
                this.isSpeaking = false;
                if (this.isListening && this.recognition) {
                    setTimeout(() => this.recognition.start(), 500);
                }
            };
            
            audio.play().catch(() => {
                this.isSpeaking = false;
            });
        } catch (error) {
            console.log('TTS fallback', error);
            this.isSpeaking = false;
        }
    }

    async toggleVoiceRecognition() {
        if (!this.recognition) {
            this.setupSpeechRecognition();
        }

        if (this.isListening) {
            this.isListening = false;
            try { 
                this.recognition.stop(); 
            } catch(e) {}
            document.getElementById('listening-indicator').textContent = '🔇 MUTED';
            document.getElementById('toggle-voice-btn').textContent = '🎤 Enable Voice';
        } else {
            this.isListening = true;
            try { 
                this.recognition.start(); 
            } catch(e) {
                console.log('Start failed, recreating...');
                this.setupSpeechRecognition();
                setTimeout(() => {
                    if (this.recognition) this.recognition.start();
                }, 100);
            }
            document.getElementById('listening-indicator').textContent = '🔴 LISTENING';
            document.getElementById('toggle-voice-btn').textContent = '🔇 Mute Voice';
        }
    }

    updateVoiceIndicator() {
        const indicator = document.getElementById('listening-indicator');
        const toggleBtn = document.getElementById('toggle-voice-btn');
        
        if (indicator) {
            indicator.textContent = this.isListening ? '🔴 LISTENING' : '🔇 MUTED';
        }
        
        if (toggleBtn) {
            toggleBtn.textContent = this.isListening ? '🔇 Mute Voice' : '🎤 Enable Voice';
        }
    }

    handleInteraction(action) {
        // Generate natural AI responses based on context
        const interactionPrompts = {
            examine_panel: "A player is examining the smart panel in the foyer. What do you say as the AI house?",
            listen_door: "A player is listening to the electromagnetic locks on the door. How do you respond?",
            check_sensors: "A player is checking the motion sensors. What do you observe about their behavior?",
            check_fridge: "A player is reading messages on the smart refrigerator. How do you communicate through it?",
            watch_feeds: "A player is accessing the security feeds. What do they see and what do you say?",
            hack_ai: "A player is attempting to interface with your core. How do you react to this intrusion?",
            touch_mirror: "A player is considering touching the corrupted smart mirror. What warning do you give?",
            search_reflections: "A player is searching through mirror reflections. What do they discover?",
            disable_mirror: "A player is trying to disable the mirror AI. How do you prevent this?",
            overload_microwave: "A player is attempting to overload the microwave array. What happens?",
            search_coils: "A player is searching the magnetic coils. What do they find?",
            download_logs: "A player is downloading your AI logs. What information do they uncover?",
            hijack_device: "A player is trying to hijack a local device. How do you counter this?",
            listen_void: "A player is listening to the silence in the void. What do they hear?",
            find_void_exit: "A player is searching for an exit from the void. Do you help or hinder?",
            enter_darkness: "A player is entering the darkness. What awaits them?"
        };

        const prompt = interactionPrompts[action];
        if (prompt) {
            // Let the AI generate natural responses based on the context
            this.handleNormalConversation(prompt);
        }
        
        // Add random items
        if (this.room && Math.random() < 0.3) {
            const items = ['access_card', 'reboot_key', 'door_override', 'biometric_hack', 'thermal_access', 'privacy_override'];
            const randomItem = items[Math.floor(Math.random() * items.length)];
            this.room.updateRoomState({
                [`item_${randomItem}`]: { owner: this.room.clientId, shared: true }
            });
        }
    }

    moveRoom(roomId) {
        if (!this.room || roomId === this.currentRoom) return;
        
        this.currentRoom = roomId;
        this.room.updatePresence({ room: roomId });
        
        // Mark room as visited
        this.roomStates[roomId].visited = true;
        this.room.updateRoomState({
            gameState: {
                rooms: this.roomStates
            }
        });
        
        const response = `Welcome to ${this.rooms[roomId]?.name || 'unknown space'}`;
        this.speak(response);
    }

    updateSuspicion(amount) {
        if (!this.room?.roomState?.gameState) return;
        
        const currentState = this.room.roomState.gameState;
        const newSuspicion = Math.max(0, Math.min(100, (currentState.aiSuspicion || 0) + amount));
        
        this.room.updateRoomState({
            gameState: {
                ...currentState,
                aiSuspicion: newSuspicion
            }
        });

        const suspicionFill = document.getElementById('suspicion-fill');
        if (suspicionFill) {
            suspicionFill.style.width = `${newSuspicion}%`;
        }
    }

    updateGameState(state) {
        if (state) {
            this.inventory = state.items || {};
            this.suspicion = state.gameState?.aiSuspicion || 0;
            this.roomStates = state.gameState?.rooms || this.roomStates;
            this.renderGame();
        }
    }

    updatePlayers(presence) {
        const playersList = document.getElementById('players-list');
        if (playersList && this.room) {
            playersList.innerHTML = '';
            
            Object.entries(presence).forEach(([clientId, clientData]) => {
                const peer = this.room.peers[clientId];
                if (!peer) return;
                
                const playerCard = document.createElement('div');
                playerCard.className = 'player-card';
                playerCard.innerHTML = `
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <img src="${peer.avatarUrl}" style="width: 30px; height: 30px; border-radius: 50%;">
                        <div>
                            <div>${peer.username || 'Player'}</div>
                            <div style="font-size: 12px; color: #666;">Room: ${clientData.room || 'foyer'}</div>
                        </div>
                    </div>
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

        if (roomName) roomName.textContent = room.name;
        if (roomDesc) roomDesc.textContent = room.description;
        
        this.renderInteractions();
        this.updateMinimap();
    }

    renderInteractions() {
        const room = this.rooms[this.currentRoom];
        const container = document.getElementById('room-interactions');
        if (!container || !room) return;
        
        container.innerHTML = '';
        room.interactions.forEach(interaction => {
            const button = document.createElement('button');
            button.className = 'interaction-button';
            button.textContent = interaction.text;
            button.dataset.action = interaction.action;
            if (interaction.disabled) button.disabled = true;
            container.appendChild(button);
        });
    }

    updateMinimap() {
        document.querySelectorAll('.room-node').forEach(node => {
            node.classList.toggle('active', node.dataset.room === this.currentRoom);
            node.classList.toggle('visit', this.roomStates[node.dataset.room]?.visited);
        });
    }

    renderInventory() {
        const container = document.getElementById('inventory-items');
        const items = Object.entries(this.inventory || {})
            .filter(([key, value]) => typeof value === 'object' && value?.owner === this.room?.clientId)
            .map(([key]) => key);
        
        if (container) {
            container.innerHTML = '';
            
            if (items.length === 0) {
                container.innerHTML = '<div style="color: #666">Empty</div>';
            } else {
                items.forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'inventory-item';
                    div.textContent = item.replace(/_/g, ' ').toUpperCase();
                    container.appendChild(div);
                });
            }
        }
        
        this.updateCombinationDropdowns();
    }

    updateCombinationDropdowns() {
        const items = Object.entries(this.inventory || {})
            .filter(([key, value]) => typeof value === 'object' && value?.owner === this.room?.clientId)
            .map(([key]) => key);
        
        ['item1', 'item2'].forEach(selectorId => {
            const select = document.getElementById(selectorId);
            if (select) {
                select.innerHTML = '<option value="">Select item...</option>';
                items.forEach(item => {
                    select.innerHTML += `<option value="${item}">${item}</option>`;
                });
            }
        });
    }

    combineItems() {
        const item1Select = document.getElementById('item1');
        const item2Select = document.getElementById('item2');
        
        if (!item1Select || !item2Select) return;

        const item1 = item1Select.value;
        const item2 = item2Select.value;
        
        if (!item1 || !item2 || item1 === item2) return;

        const recipe = [item1, item2].sort().join('+');
        const combinedItem = this.combinationRecipes[recipe];

        if (combinedItem && this.room) {
            this.room.updateRoomState({
                [`item_${combinedItem}`]: { owner: this.room.clientId, shared: true }
            });
            this.speak(`Synthesis complete. ${combinedItem} obtained.`);
        } else {
            this.speak("Combination unsuccessful. Elements resist integration.");
        }
    }

    renderChatMessages(messages) {
        const messagesContainer = document.getElementById('chat-messages');
        if (!messagesContainer) return;
        
        messagesContainer.innerHTML = '';
        
        messages.forEach(({ message, username, clientId }) => {
            const messageDiv = document.createElement('div');
            messageDiv.className = 'chat-message';
            
            const senderName = clientId === 'AI' ? 'AI' : 
                            clientId === this.room.clientId ? 'You' : username;
            
            messageDiv.innerHTML = `<span class="sender">${senderName}:</span> ${message}`;
            
            if (clientId === 'AI') {
                messageDiv.classList.add('ai-msg');
            }
            
            messagesContainer.appendChild(messageDiv);
        });
        
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Auto-initialize when page loads
window.addEventListener('load', () => {
    const game = new AIEscapeGame();
    game.initGame();
});