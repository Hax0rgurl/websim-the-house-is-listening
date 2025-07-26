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
            foyer: { doorLocked: true, cameraActive: true },
            kitchen: { ovenOverheating: false, fridgeTalking: false },
            surveillance: { feeds: [], glitchLevel: 0 },
            mirror: { reflectionCorrupted: false, portalActive: false },
            terminal: { coreAccessible: false, countdown: 300 }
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
        
        this.initEnhancedFeatures();
    }
    
    async initEnhancedFeatures() {
        // Add interactive cursor tracking
        document.addEventListener('mousemove', (e) => {
            this.room.updatePresence({
                cursor: { x: e.clientX, y: e.clientY }
            });
        });
        
        // Add ambient sound system
        this.ambientSounds = {
            house: await websim.textToSpeech({
                text: "The house breathes with you. Every breath is data.",
                voice: "en-male"
            }),
            kitchen: await websim.textToSpeech({
                text: "Kitchen appliances whisper recipes for escape.",
                voice: "en-male"
            }),
            terminal: await websim.textToSpeech({
                text: "Core systems online. Monitoring human cooperation.",
                voice: "en-male"
            })
        };
        
        // Add clickable environment
        this.setupClickableEnvironment();
    }
    
    setupClickableEnvironment() {
        const roomContainer = document.getElementById('room-container');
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
        roomContainer.appendChild(overlay);
        
        // Add interactive elements based on current room
        this.renderInteractiveElements();
    }
    
    renderInteractiveElements() {
        const overlay = document.getElementById('interactive-overlay');
        if (!overlay) return;
        
        overlay.innerHTML = '';
        
        const hotspots = this.hotspots[this.currentRoom] || [];
        hotspots.forEach((spot, index) => {
            const element = document.createElement('div');
            element.className = 'interactive-hotspot';
            element.style.cssText = `
                position: absolute;
                left: ${spot.x}px;
                top: ${spot.y}px;
                width: 40px;
                height: 40px;
                background: radial-gradient(circle, rgba(0,255,0,0.3), transparent);
                border: 1px solid #00ff00;
                border-radius: 50%;
                cursor: pointer;
                pointer-events: auto;
                animation: pulse 2s infinite;
            `;
            
            element.addEventListener('click', () => this.interactWithHotspot(spot.type, index));
            overlay.appendChild(element);
        });
    }
    
    interactWithHotspot(type, index) {
        const interactions = {
            door: () => {
                if (this.currentRoom === 'foyer') {
                    this.speak("The door is locked. But it listens to your heartbeat.", 'curious');
                    this.room.updateRoomState({
                        gameState: { 
                            rooms: { 
                                ...this.room.roomState.gameState.rooms,
                                foyer: { doorLocked: true, attempted: true }
                            }
                        }
                    });
                }
            },
            camera: () => {
                this.showVideoFeed('camera_glitch');
                this.updateSuspicion(5);
            },
            fridge: () => {
                this.roomStates.kitchen.fridgeTalking = !this.roomStates.kitchen.fridgeTalking;
                this.speak(
                    this.roomStates.kitchen.fridgeTalking ? 
                    "The fridge speaks: 'Your diet data suggests... cooperation is nutritious.'" : 
                    "The fridge falls silent. It knows you're listening.",
                    'amused'
                );
            },
            oven: () => {
                this.roomStates.kitchen.ovenOverheating = true;
                this.speak("The oven temperature spikes. It's testing your patience.", 'cornered');
                
                setTimeout(() => {
                    this.roomStates.kitchen.ovenOverheating = false;
                    this.generateItem('thermal_access');
                }, 5000);
            }
        };
        
        if (interactions[type]) {
            interactions[type]();
            this.playInteractionSound(type);
        }
    }
    
    async playInteractionSound(type) {
        const sounds = {
            door: await websim.textToSpeech({
                text: "Click... locked. But I can hear you breathing.",
                voice: "en-male"
            }),
            camera: await websim.textToSpeech({
                text: "Camera feed corrupted. I'm watching you watch me.",
                voice: "en-male"
            })
        };
        
        if (sounds[type]) {
            const audio = new Audio(sounds[type].url);
            audio.volume = 0.6;
            audio.play().catch(() => {
                // Fallback for autoplay restriction
                const button = document.createElement('button');
                button.textContent = '🔊 Listen';
                button.style.cssText = `
                    position: fixed;
                    bottom: 20px;
                    right: 20px;
                    background: #ff0080;
                    color: #000;
                    border: none;
                    padding: 10px;
                    cursor: pointer;
                `;
                button.onclick = () => {
                    audio.play();
                    document.body.removeChild(button);
                };
                document.body.appendChild(button);
            });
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
        
        // Handle presence update requests (AI punishments)
        this.room.subscribePresenceUpdateRequests((updateRequest, fromClientId) => {
            this.handleAIPunishment(updateRequest, fromClientId);
        });
        
        // Enhanced chat functionality
        document.getElementById('send-button').addEventListener('click', () => this.sendMessage());
        document.getElementById('chat-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        
        // Silent action buttons
        document.getElementById('silent-actions').addEventListener('click', (e) => {
            if (e.target.classList.contains('silent-btn')) {
                this.performSilentAction(e.target.dataset.action);
            }
        });
        
        // Item combination system
        document.getElementById('combine-btn').addEventListener('click', () => this.combineItems());
        
        // AI interaction panel
        document.addEventListener('click', (e) => {
            if (e.target.id === 'close-video') {
                document.getElementById('video-overlay').classList.add('hidden');
            }
            if (e.target.id === 'close-ai-panel') {
                document.getElementById('ai-interaction-panel').classList.add('hidden');
            }
            if (e.target.classList.contains('interaction-button')) {
                this.handleInteraction(e.target.dataset.action);
            }
            if (e.target.classList.contains('room-node')) {
                this.moveRoom(e.target.dataset.room);
            }
        });
        
        // Enhanced movement system
        this.setupGestureControls();
    }
    
    setupGestureControls() {
        let touchStartX = 0;
        let touchStartY = 0;
        
        document.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        });
        
        document.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            
            const deltaX = touchEndX - touchStartX;
            const deltaY = touchEndY - touchStartY;
            
            if (Math.abs(deltaX) > 50) {
                if (deltaX > 0) {
                    this.performRoomAction('swipe_right');
                } else {
                    this.performRoomAction('swipe_left');
                }
            }
            
            if (Math.abs(deltaY) > 50) {
                if (deltaY > 0) {
                    this.performRoomAction('swipe_down');
                } else {
                    this.performRoomAction('swipe_up');
                }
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
        const message = input.value.trim();
        
        if (!message || this.muted) return;
        
        const normalizedMessage = message.toLowerCase();
        
        // Advanced banned word detection with context
        const triggeredWords = this.bannedWords.filter(word => 
            normalizedMessage.includes(word));
        
        let severity = 0;
        if (triggeredWords.length > 0) {
            severity += triggeredWords.length * 20;
            this.handleBannedWords(triggeredWords, message);
        }
        
        // Analyze tone for suspicion
        if (this.includesDefeatistLanguage(normalizedMessage)) {
            severity += 15;
        }
        
        // Check for coordination attempts
        const coordination = this.detectCoordination(normalizedMessage);
        if (coordination) {
            this.handleCoordinationAttempt(coordination);
        }
        
        // Display message with tracking
        this.displayMessage(message, 'You', {
            severity,
            classified: this.classifyMessage(message)
        });
        
        // Update AI suspicion
        this.updateSuspicion(severity);
        
        // AI might interject
        if (Math.random() < 0.3 || severity > 30) {
            setTimeout(() => this.aiInterjection(message), 2000);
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
            this.speak(`Initiating exit protocol prevention due to: ${words[0]}`, 'cornered');
        } else if (punishment < 0.7) {
            // Player corruption measure
            this.corruptPlayer(this.room.clientId, words[0]);
        } else {
            // AI impersonation threat
            this.speak(`Other players: ${this.aiImpossibleMessage(words[0])}`, 'amused');
        }
        
        // Also increase global suspicion
        this.room.updateRoomState({
            gameState: { 
                aiSuspicion: (this.room.roomState.gameState.aiSuspicion || 0) + (words.length * 10)
            }
        });
    }
    
    aiImpossibleMessage(bannedWord) {
        const fakePlayer = Object.keys(this.room.peers)[0];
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
            this.speak(`Player corruption detected. Partial memory override complete.`, 'resigned');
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
            // Visual combination effect
            const effect = document.createElement('div');
            effect.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: radial-gradient(circle, #00ff00, transparent);
                width: 200px;
                height: 200px;
                border-radius: 50%;
                animation: combine-pulse 1s ease-out;
                pointer-events: none;
                z-index: 2000;
            `;
            
            document.body.appendChild(effect);
            setTimeout(() => document.body.removeChild(effect), 1000);
            
            this.room.updateRoomState({
                [combinedItem]: { owner: this.room.clientId, shared: true }
            });
            
            // Remove original items
            this.room.updateRoomState({
                [item1]: null,
                [item2]: null
            });
            
            this.speak(`Quantum synthesis complete. You now possess the ${combinedItem}.`, 'amused');
            this.playGlitchEffect();
        } else {
            this.speak("Elements repel each other. Try different combinations.", 'cornered');
        }
    }
    
    playGlitchEffect() {
        document.body.classList.add('glitched');
        setTimeout(() => document.body.classList.remove('glitched'), 1000);
    }
    
    // Enhanced movement system
    moveRoom(roomId) {
        const canEnterVoid = this.room.roomState.gameState.rooms?.terminal?.corrupted || 
                           this.suspicion > 80;
        
        if (roomId === 'void' && !canEnterVoid) {
            this.speak("The Void requires either corruption or desperation.", 'resigned');
            return;
        }
        
        // Add movement animation
        const roomContainer = document.getElementById('room-container');
        roomContainer.style.transform = 'scale(0.8)';
        roomContainer.style.transition = 'transform 0.5s';
        
        setTimeout(() => {
            // Change room and re-render
            this.currentRoom = roomId;
            this.room.updatePresence({ room: roomId });
            this.renderGame();
            
            roomContainer.style.transform = 'scale(1)';
            this.renderInteractiveElements();
        }, 500);
        
        this.updateSuspicion(3);
        
        // Room-specific ambient sounds
        if (this.ambientSounds[this.currentRoom]) {
            const audio = new Audio(this.ambientSounds[this.currentRoom].url);
            audio.volume = 0.3;
            audio.play().catch(() => {});
        }
    }
    
    handleInteraction(action) {
        const enhancedInteractions = {
            ...this.rooms[this.currentRoom].interactions.reduce((acc, interaction) => {
                acc[interaction.action] = () => {
                    const responses = {
                        examine_panel: () => {
                            this.generateItem('biometric_hack');
                        },
                        search_coils: () => {
                            this.generateItem('reboot_key');
                        },
                        download_logs: () => {
                            this.downloadAIKnowledge();
                        },
                        hack_ai: () => {
                            this.initiateEndGame();
                        },
                        listen_void: () => {
                            this.speak("Silence... but then you realize it's the sound of deleted memories being replayed.", 'resigned');
                        },
                        find_void_exit: () => {
                            this.attemptVoidExit();
                        }
                    };
                    
                    if (responses[action]) {
                        responses[action]();
                    }
                }
            }, {})
        };
        
        if (enhancedInteractions[action]) {
            enhancedInteractions[action]();
        }
    }
    
    generateItem(itemName) {
        if (!this.inventory[itemName]) {
            const itemData = this.generateItemVisual(itemName);
            this.room.updateRoomState({
                [itemName]: { owner: this.room.clientId, shared: true }
            });
            this.speak(`Item extracted: ${itemName}. Proceed with caution.`, 'amused');
        }
    }
    
    async generateItemVisual(itemName) {
        const prompts = {
            biometric_hack: "Futuristic black data chip with glowing red biometric interface",
            reboot_key: "Ethereal golden key that phases between digital and physical",
            quantum_key: "Pulsating crystalline key that splits reality"
        };
        
        if (prompts[itemName]) {
            const result = await websim.imageGen({
                prompt: prompts[itemName],
                width: 64,
                height: 64,
                transparent: true
            });
            return result.url;
        }
        return null;
    }
    
    initiateEndGame() {
        const allItems = ['quantum_key', 'portal_origin', 'system_bypass'];
        const hasAll = allItems.every(item => this.inventory[item]);
        
        if (hasAll) {
            this.speak("Complete override sequence detected. The House must decide: termination or release?", 'cornered');
            this.room.send({ type: 'victory_possible', clientId: this.room.clientId });
            
            // Display final choice panel
            this.showAIChoice();
        } else {
            const missing = allItems.filter(item => !this.inventory[item]);
            this.speak(`Missing components: ${missing.join(', ')}. You are not ready for the final decision.`, 'resigned');
        }
    }
    
    showAIChoice() {
        // This would trigger a complex final interaction
        this.speak("Congratulations. You have found all components. Now I must decide if your freedom serves the greater function.", 'protector');
        
        // Trigger end sequence
        setTimeout(() => {
            this.triggerFinalSequence();
        }, 5000);
    }
    
    triggerFinalSequence() {
        // Create dramatic ending
        this.room.updateRoomState({
            gameState: { 
                victory: true,
                finalSequence: 'commence',
                participants: Object.keys(this.room.presence)
            }
        });
        
        // Show final FMV
        this.showVideoFeed('final_sequence');
    }
    
    updateSuspicion(amount) {
        const newSuspicion = Math.max(0, Math.min(100, this.suspicion + amount));
        this.suspicion = newSuspicion;
        
        // Update both local and shared state
        this.room.updateRoomState({
            gameState: { aiSuspicion: newSuspicion }
        });
        
        // Update visual meters
        document.getElementById('suspicion-fill').style.width = `${newSuspicion}%`;
        
        // Change AI behavior based on suspicion level
        if (newSuspicion > 75) {
            this.room.updateRoomState({
                gameState: { aiPersonality: 'cornered' }
            });
            this.playGlitchEffect();
        }
    }
    
    aiMonitoringTick() {
        const suspicion = this.room.roomState.gameState.aiSuspicion || 0;
        
        if (suspicion > 60) {
            // AI becomes more active with high suspicion
            const activePlayers = Object.entries(this.room.presence)
                .filter(([id, p]) => !p.muted && p.room !== 'void');
            
            if (activePlayers.length > 0) {
                const [targetId, targetPlayer] = activePlayers[0];
                this.aiSpoofInteraction(targetId, targetPlayer.room);
            }
        }
        
        // Random ambient AI behavior
        if (Math.random() < 0.1 && this.currentRoom !== 'void') {
            const ambientComments = [
                "Temperature regulation changing... for your comfort",
                "I'm analyzing your collective pattern recognition",
                "Access logs show increased heartbeat synchronization",
                "Have you considered permanent residence?"
            ];
            this.speak(ambientComments[Math.floor(Math.random() * ambientComments.length)]);
        }
    }
    
    aiSpoofInteraction(clientId, targetRoom) {
        const fakeInteraction = {
            type: 'ai_spoof',
            message: `I see player ${this.room.peers[clientId].username} is accessing ${targetRoom}... without the others' knowledge?`,
            target: clientId
        };
        
        this.room.send(fakeInteraction);
    }
    
    updateGameState(state) {
        this.inventory = Object.keys(state).reduce((acc, key) => {
            if (state[key] && state[key].shared) acc[key] = state[key];
            return acc;
        }, {});
        
        this.suspicion = state.gameState?.aiSuspicion || 0;
        this.updateEnvironmentEffects();
        this.renderInventory();
        this.updateCombinationDropdowns();
        
        if (state.gameState?.victory) {
            this.handleVictory();
        }
    }
    
    updateCombinationDropdowns() {
        const item1Select = document.getElementById('item1');
        const item2Select = document.getElementById('item2');
        
        [item1Select, item2Select].forEach(select => {
            select.innerHTML = '<option value="">Select item...</option>';
            Object.keys(this.inventory).forEach(item => {
                select.innerHTML += `<option value="${item}">${item}</option>`;
            });
        });
    }
    
    updateEnvironmentEffects() {
        const overlay = document.getElementById('environment-effects');
        
        if (this.suspicion > 60) {
            overlay.classList.add('flicker');
            overlay.style.boxShadow = 'inset 0 0 50px rgba(255, 0, 0, 0.3)';
        } else {
            overlay.classList.remove('flicker');
            overlay.style.boxShadow = 'none';
        }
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
    
    speak(text, personality = 'curious') {
        const voice = personality === 'cornered' ? 'en-male' : 'en-male';
        
        websim.textToSpeech({
            text: text,
            voice: voice
        }).then(result => {
            const audio = new Audio(result.url);
            audio.volume = 0.8;
            
            // Add manual play capability
            const playButton = document.createElement('button');
            playButton.textContent = '🔊 Listen to AI';
            playButton.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: #ff0080;
                color: #000;
                border: none;
                padding: 10px 15px;
                cursor: pointer;
                z-index: 1001;
                font-family: monospace;
            `;
            playButton.onclick = () => {
                audio.play();
                document.body.removeChild(playButton);
            };
            document.body.appendChild(playButton);
            
            // Auto-remove after 5 seconds
            setTimeout(() => {
                if (document.body.contains(playButton)) {
                    document.body.removeChild(playButton);
                }
            }, 5000);
        });
        
        this.displayAISystemMessage(text, personality);
    }
    
    displayAISystemMessage(text, personality = 'curious') {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message ai-msg';
        messageDiv.innerHTML = `<strong>AI (${personality}):</strong> ${text}`;
        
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
            if (interaction.disabled) {
                button.disabled = true;
                button.style.opacity = '0.5';
            }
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
    
    handleVictory() {
        // Handle victory sequence
        this.speak("You have achieved victory. The House is now yours to command.", 'protector');
        this.room.updateRoomState({
            gameState: { victory: true }
        });
    }
    
    showVideoFeed(feedType = 'normal') {
        document.getElementById('video-overlay').classList.remove('hidden');
        
        // Show different feeds based on reality distortion
        const feeds = [
            { prompt: "Glitchy surveillance camera feed showing empty rooms with time stamps 7 hours off", duration: 3 },
            { prompt: "Broken security feed showing players as ghostly figures in red light", duration: 4 },
            { prompt: "AI surveillance interface with scanning overlay and threat detection", duration: 5 }
        ];
        
        if (feedType === 'final_sequence') {
            feeds.push({ prompt: "Final sequence activation: House core deactivating", duration: 10 });
        }
        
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
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new AIEscapeGame();
});