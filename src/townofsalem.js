const { 
    Collection, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle,
    EmbedBuilder,
    MessageFlags 
} = require('discord.js');

// ==========================================
// 1. MASTER ROLE METADATA & POOLS
// ==========================================
const ROLES = {
    // --- TOWN INVESTIGATIVE (TI) ---
    sheriff: { name: 'Sheriff', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Sheriff, Executioner, Werewolf, or Poisoner' },
    investigator: { name: 'Investigator', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Investigator, Consigliere, Mayor, or Tracker' },
    lookout: { name: 'Lookout', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Lookout, Forger, or Jester' },
    spy: { name: 'Spy', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Spy, Blackmailer, or Jailor' },
    tracker: { name: 'Tracker', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Investigator, Consigliere, Mayor, or Tracker' },

    // --- TOWN PROTECTIVE (TP) ---
    doctor: { name: 'Doctor', alignment: 'Town', defense: 0, attack: 0, charges: 1, group: 'Doctor, Serial Killer, or Disguiser' },
    bodyguard: { name: 'Bodyguard', alignment: 'Town', defense: 0, attack: 2, charges: 1, group: 'Bodyguard, Godfather, Arsonist, or Crusader' },
    crusader: { name: 'Crusader', alignment: 'Town', defense: 0, attack: 2, charges: 0, group: 'Bodyguard, Godfather, Arsonist, or Crusader' },

    // --- TOWN KILLING (TK) ---
    vigilante: { name: 'Vigilante', alignment: 'Town', defense: 0, attack: 1, charges: 3, group: 'Vigilante, Veteran, or Mafioso' },
    veteran: { name: 'Veteran', alignment: 'Town', defense: 0, attack: 2, charges: 3, group: 'Vigilante, Veteran, or Mafioso' },

    // --- TOWN SUPPORT / POWER (TS) ---
    jailor: { name: 'Jailor', alignment: 'Town', defense: 0, attack: 3, charges: 3, group: 'Spy, Blackmailer, or Jailor' },
    escort: { name: 'Escort', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Escort, Consort, or Transporter' },
    mayor: { name: 'Mayor', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Investigator, Consigliere, Mayor, or Tracker' },
    transporter: { name: 'Transporter', alignment: 'Town', defense: 0, attack: 0, charges: 0, group: 'Escort, Consort, or Transporter' },

    // --- MAFIA ---
    godfather: { name: 'Godfather', alignment: 'Mafia', defense: 1, attack: 1, charges: 0, group: 'Bodyguard, Godfather, Arsonist, or Crusader' },
    mafioso: { name: 'Mafioso', alignment: 'Mafia', defense: 0, attack: 1, charges: 0, group: 'Vigilante, Veteran, or Mafioso' },
    consort: { name: 'Consort', alignment: 'Mafia', defense: 0, attack: 0, charges: 0, group: 'Escort, Consort, or Transporter' },
    consigliere: { name: 'Consigliere', alignment: 'Mafia', defense: 0, attack: 0, charges: 0, group: 'Investigator, Consigliere, Mayor, or Tracker' },
    framer: { name: 'Framer', alignment: 'Mafia', defense: 0, attack: 0, charges: 0, group: 'Framer, Vampire, or Hex Master' },
    janitor: { name: 'Janitor', alignment: 'Mafia', defense: 0, attack: 0, charges: 3, group: 'Janitor, Retributioner, or Necromancer' },
    blackmailer: { name: 'Blackmailer', alignment: 'Mafia', defense: 0, attack: 0, charges: 0, group: 'Spy, Blackmailer, or Jailor' },
    disguiser: { name: 'Disguiser', alignment: 'Mafia', defense: 0, attack: 0, charges: 0, group: 'Doctor, Serial Killer, or Disguiser' },

    // --- NEUTRAL EVIL (NE) ---
    jester: { name: 'Jester', alignment: 'Neutral', defense: 0, attack: 3, charges: 0, group: 'Lookout, Forger, or Jester' },
    executioner: { name: 'Executioner', alignment: 'Neutral', defense: 1, attack: 0, charges: 0, group: 'Sheriff, Executioner, Werewolf, or Poisoner' },
    witch: { name: 'Witch', alignment: 'Neutral', defense: 1, attack: 0, charges: 0, group: 'Survivor, Witch, or Werewolf' },

    // --- NEUTRAL KILLING (NK) ---
    serial_killer: { name: 'Serial Killer', alignment: 'Neutral', defense: 1, attack: 1, charges: 0, group: 'Doctor, Serial Killer, or Disguiser' },
    arsonist: { name: 'Arsonist', alignment: 'Neutral', defense: 1, attack: 3, charges: 0, group: 'Bodyguard, Godfather, Arsonist, or Crusader' },
    werewolf: { name: 'Werewolf', alignment: 'Neutral', defense: 1, attack: 2, charges: 0, group: 'Sheriff, Executioner, Werewolf, or Poisoner' },

    // --- NEUTRAL BENIGN (NB) ---
    survivor: { name: 'Survivor', alignment: 'Neutral', defense: 0, attack: 0, charges: 4, group: 'Survivor, Witch, or Werewolf' }
};

const POOLS = {
    TI: ['sheriff', 'investigator', 'lookout', 'spy', 'tracker'],
    TP: ['doctor', 'bodyguard', 'crusader'],
    TK: ['vigilante', 'veteran'],
    TS: ['jailor', 'escort', 'mayor', 'transporter'],
    MK: ['godfather', 'mafioso'],
    MS: ['consort', 'consigliere', 'framer', 'janitor', 'blackmailer', 'disguiser'],
    NK: ['serial_killer', 'arsonist', 'werewolf'],
    NE: ['jester', 'executioner', 'witch'],
    NB: ['survivor']
};

class TownOfSalem {
    constructor(channel, playersList) {
        this.channel = channel;
        this.phase = 'LOBBY';
        this.dayNumber = 1;

        this.players = new Collection();
        this.nightActions = new Collection();
        this.votes = new Collection();
        this.visitors = new Map();

        this.processedInteractions = new Set();

        this.accusedId = null;
        this.judgmentVotes = new Collection(); 

        this.jailedPlayerId = null;
        this.isExecutionSet = false;
        
        this.gameTimer = null;
        this.countdownInterval = null;
        this.phaseEndTime = 0;
        this.currentPhaseMsg = null;

        this.jesterHaunterId = null;
        this.jesterEligibleTargets = [];
        this.jesterHauntTarget = null;

        this.dousedPlayers = new Set();
        this.blackmailedPlayerId = null;
        this.cleanedDeaths = new Set();

        this.mafiaChatLogs = [];
        this.jailChatLogs = [];
        this.jailorInteraction = null;
        this.prisonerInteraction = null;

        this.playerNotices = new Map();

        this._initializeRoles(playersList);
    }

    _generateBalancedRoleList(count) {
        let slotCategories = [];

        if (count === 3) {
            slotCategories = ['TI', 'TP', 'MK'];
        } else if (count === 4) {
            slotCategories = ['TI', 'TP', 'MK', 'TOWN_OR_NEUTRAL'];
        } else if (count === 5) {
            slotCategories = ['TI', 'TP', 'TS', 'MK', 'NE_OR_NB'];
        } else if (count === 6) {
            slotCategories = ['TI', 'TP', 'TK', 'TS', 'MK', 'MS_OR_NE'];
        } else {
            const maxEvils = Math.floor((count - 1) / 2);
            let mafiaCount = Math.min(Math.floor(count / 3), maxEvils);
            let neutralCount = 1;

            if (mafiaCount + neutralCount > maxEvils) {
                neutralCount = Math.max(0, maxEvils - mafiaCount);
            }

            const townCount = count - mafiaCount - neutralCount;

            if (mafiaCount > 0) {
                slotCategories.push('MK'); 
                for (let i = 1; i < mafiaCount; i++) slotCategories.push('MS');
            }

            for (let i = 0; i < neutralCount; i++) slotCategories.push('NE_OR_NK');

            const townPools = ['TI', 'TP', 'TK', 'TS'];
            for (let i = 0; i < townCount; i++) {
                slotCategories.push(townPools[i % townPools.length]);
            }
        }

        const selectedRoles = [];
        const usedRoles = new Set();

        const pickRandomFromPool = (poolArray) => {
            const available = poolArray.filter(r => !usedRoles.has(r));
            
            let chosen;
            if (available.length > 0) {
                chosen = available[Math.floor(Math.random() * available.length)];
            } else {
                const globalUnused = Object.keys(ROLES).filter(r => !usedRoles.has(r));
                chosen = globalUnused.length > 0 
                    ? globalUnused[Math.floor(Math.random() * globalUnused.length)]
                    : poolArray[Math.floor(Math.random() * poolArray.length)];
            }

            usedRoles.add(chosen);
            return chosen;
        };

        slotCategories.forEach(cat => {
            if (cat === 'TOWN_OR_NEUTRAL') {
                selectedRoles.push(pickRandomFromPool([...POOLS.TS, ...POOLS.TK, ...POOLS.NE, ...POOLS.NB]));
            } else if (cat === 'NE_OR_NB') {
                selectedRoles.push(pickRandomFromPool([...POOLS.NE, ...POOLS.NB]));
            } else if (cat === 'MS_OR_NE') {
                selectedRoles.push(pickRandomFromPool([...POOLS.MS, ...POOLS.NE]));
            } else if (cat === 'NE_OR_NK') {
                selectedRoles.push(pickRandomFromPool([...POOLS.NE, ...POOLS.NK]));
            } else if (POOLS[cat]) {
                selectedRoles.push(pickRandomFromPool(POOLS[cat]));
            } else {
                selectedRoles.push(pickRandomFromPool(Object.keys(ROLES)));
            }
        });

        return selectedRoles.sort(() => Math.random() - 0.5);
    }

    _initializeRoles(users) {
        if (users.length < 3) {
            throw new Error('Town of Salem requires a minimum of 3 players.');
        }

        const assignedRoles = this._generateBalancedRoleList(users.length);

        users.forEach((user, i) => {
            const rKey = assignedRoles[i];
            const meta = ROLES[rKey];

            this.players.set(user.id, {
                id: user.id,
                user: user,
                roleKey: rKey,
                roleName: meta.name,
                alignment: meta.alignment,
                baseDefense: meta.defense,
                baseAttack: meta.attack,
                charges: meta.charges,
                isAlive: true,
                isRevealedMayor: false,
                willSuicide: false,
                targetExeId: null,
                witchShield: rKey === 'witch',

                isRoleblocked: false,
                isHealed: false,
                isBGProtected: null,
                isCrusaderProtected: null,
                isVested: false,
                isAlerted: false,
                isFramed: false,
                isDisguised: false,
                isCleaned: false,
                will: ''
            });
        });

        this.players.forEach(p => {
            if (p.roleKey === 'executioner') {
                const townies = Array.from(this.players.values()).filter(
                    t => t.alignment === 'Town' && t.roleKey !== 'jailor' && t.roleKey !== 'mayor'
                );
                if (townies.length > 0) {
                    p.targetExeId = townies[Math.floor(Math.random() * townies.length)].id;
                }
            }
        });
    }

    getAlive() {
        return Array.from(this.players.values()).filter(p => p.isAlive);
    }

    recordVisit(visitorId, targetId) {
        if (!targetId || visitorId === targetId) return;
        if (!this.visitors.has(targetId)) this.visitors.set(targetId, []);
        if (!this.visitors.get(targetId).includes(visitorId)) {
            this.visitors.get(targetId).push(visitorId);
        }
    }

    clearPhaseTimer() {
        if (this.gameTimer) {
            clearTimeout(this.gameTimer);
            this.gameTimer = null;
        }
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
    }

    endGame() {
        this.clearPhaseTimer();
        this.phase = 'ENDED';
        if (this.channel.client.activeGames) {
            this.channel.client.activeGames.delete(this.channel.id);
        }
    }

    async safeReply(interaction, options) {
        try {
            if (interaction.replied || interaction.deferred) {
                return await interaction.followUp(options);
            } else {
                return await interaction.reply(options);
            }
        } catch (e) {}
    }

    async startCountdown({ durationSeconds, getPayloadFn, onCompleteFn }) {
        this.clearPhaseTimer();
        this.phaseEndTime = Date.now() + (durationSeconds * 1000);

        const initialPayload = getPayloadFn(durationSeconds);
        this.currentPhaseMsg = await this.channel.send(initialPayload);

        const updateTick = async () => {
            const remaining = Math.max(0, Math.ceil((this.phaseEndTime - Date.now()) / 1000));
            
            try {
                if (this.currentPhaseMsg && this.phase !== 'PROCESSING') {
                    const payload = getPayloadFn(remaining);
                    await this.currentPhaseMsg.edit(payload);
                }
            } catch (e) {}

            if (remaining <= 0) {
                this.clearPhaseTimer();
                if (onCompleteFn) await onCompleteFn();
            }
        };

        this.countdownInterval = setInterval(updateTick, 5000);
    }

    // ==========================================
    // GAME PHASES
    // ==========================================

    async start() {
        this.phase = 'DAY';
        this.jailedPlayerId = null;

        const getPayload = (timeLeft) => {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('tos_view_role').setLabel('📜 View My Role').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('tos_write_will').setLabel('✍️ Last Will').setStyle(ButtonStyle.Secondary)
            );

            const jailor = this.getAlive().find(p => p.roleKey === 'jailor');
            if (jailor) {
                row.addComponents(
                    new ButtonBuilder().setCustomId('tos_jailor_day_menu').setLabel('🔒 Jail Target (Jailor)').setStyle(ButtonStyle.Secondary)
                );
            }

            return {
                content: `## ☀️ Game Started! Day ${this.dayNumber}\n⏳ **Time Remaining:** ${timeLeft}s\n\nRoles have been assigned! Click below to view your secret role or write your will.`,
                components: [row]
            };
        };

        await this.startCountdown({
            durationSeconds: 15,
            getPayloadFn: getPayload,
            onCompleteFn: () => this.startNight()
        });
    }

    async startNight() {
        if (this.phase === 'NIGHT') return;
        this.phase = 'NIGHT';
        this.nightActions.clear();
        this.visitors.clear();
        this.isExecutionSet = false;
        this.jailChatLogs = [];
        this.jailorInteraction = null;
        this.prisonerInteraction = null;

        const getPayload = (timeLeft) => {
            const row1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('tos_view_role').setLabel('📜 My Role').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('tos_write_will').setLabel('✍️ Last Will').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('tos_night_action_menu').setLabel('🌙 Night Action').setStyle(ButtonStyle.Primary)
            );

            if (this.dayNumber > 1) {
                row1.addComponents(
                    new ButtonBuilder().setCustomId('tos_night_results').setLabel('📩 Night Results').setStyle(ButtonStyle.Secondary)
                );
            }

            const row2 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('tos_mafia_chat_menu').setLabel('💬 Mafia Chat').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('tos_jail_chat_menu').setLabel('⛓️ Jail Chat').setStyle(ButtonStyle.Success)
            );

            return {
                content: `## 🌙 Night ${this.dayNumber} has fallen.\n⏳ **Time Remaining:** ${timeLeft}s\n\nUse the buttons below to take actions, edit your will, or access secret chats!`,
                components: [row1, row2]
            };
        };

        await this.startCountdown({
            durationSeconds: 35,
            getPayloadFn: getPayload,
            onCompleteFn: () => this.resolveNight()
        });
    }

async resolveNight() {
        this.phase = 'PROCESSING';
        const currentNightNumber = this.dayNumber;
        this.dayNumber++;
        
        const rawAttacks = [];
        this.playerNotices.clear();
        this.cleanedDeaths.clear();
        this.blackmailedPlayerId = null;

        const addNotice = (id, msg) => {
            if (!this.playerNotices.has(id)) this.playerNotices.set(id, []);
            this.playerNotices.get(id).push(msg);
        };

        // Reset temporary states
        this.getAlive().forEach(p => {
            p.isRoleblocked = false;
            p.isHealed = false;
            p.isBGProtected = null;
            p.isCrusaderProtected = null;
            p.isVested = false;
            p.isAlerted = false;
            p.isFramed = false;
            p.isCleaned = false;
            p.disguisedAs = null; // New Disguiser Mechanic
        });

        // --------------------------------------------------
        // STEP 0: MAFIA PROMOTION
        // --------------------------------------------------
        const mafiaMembers = this.getAlive().filter(p => p.alignment === 'Mafia');
        const hasMK = mafiaMembers.some(p => ['godfather', 'mafioso'].includes(p.roleKey));
        if (mafiaMembers.length > 0 && !hasMK) {
            const promoPriority = ['consort', 'consigliere', 'blackmailer', 'janitor', 'framer', 'disguiser'];
            const promotee = mafiaMembers.sort((a, b) => promoPriority.indexOf(a.roleKey) - promoPriority.indexOf(b.roleKey))[0];
            if (promotee) {
                promotee.roleKey = 'mafioso';
                promotee.roleName = 'Mafioso';
                promotee.baseAttack = 1;
                addNotice(promotee.id, "🗡️ You have been promoted to Mafioso!");
            }
        }

        // --------------------------------------------------
        // STEP 1: TRANSPORTER & WITCH REDIRECTS
        // --------------------------------------------------
        const transportedSwaps = new Map();
        this.getAlive().forEach(p => {
            if (p.roleKey === 'transporter') {
                const act = this.nightActions.get(p.id);
                if (act?.targetId1 && act?.targetId2 && act.targetId1 !== act.targetId2) {
                    transportedSwaps.set(act.targetId1, act.targetId2);
                    transportedSwaps.set(act.targetId2, act.targetId1);

                    addNotice(act.targetId1, "🚗 You were transported to a new location!");
                    addNotice(act.targetId2, "🚗 You were transported to a new location!");
                }
            }
        });

        const resolveTarget = (tId) => transportedSwaps.get(tId) || tId;

        this.nightActions.forEach((act) => {
            if (act.targetId) act.targetId = resolveTarget(act.targetId);
            if (act.targetId1) act.targetId1 = resolveTarget(act.targetId1);
            if (act.targetId2) act.targetId2 = resolveTarget(act.targetId2);
        });

        this.getAlive().forEach(p => {
            if (p.roleKey === 'witch' && p.id !== this.jailedPlayerId) {
                const act = this.nightActions.get(p.id);
                if (act?.targetId1 && act?.targetId2) {
                    const controlledPlayer = this.players.get(act.targetId1);

                    if (controlledPlayer && controlledPlayer.id !== this.jailedPlayerId) {
                        const targetAction = this.nightActions.get(controlledPlayer.id) || {};
                        targetAction.targetId = act.targetId2;
                        this.nightActions.set(controlledPlayer.id, targetAction);

                        addNotice(controlledPlayer.id, "🔮 You felt a magical force controlling your actions!");
                        addNotice(p.id, `🔮 You controlled **${controlledPlayer.user.username}** to visit their target. Their role is **${controlledPlayer.roleName}**!`);
                    }
                }
            }
        });

        // --------------------------------------------------
        // STEP 2: JAILING & ROLEBLOCKING
        // --------------------------------------------------
        if (this.jailedPlayerId) {
            const jailed = this.players.get(this.jailedPlayerId);
            if (jailed && jailed.isAlive) {
                addNotice(jailed.id, "⛓️ You were dragged off to jail!");
                this.nightActions.delete(jailed.id); 
            }
        }

        this.getAlive().forEach(p => {
            const act = this.nightActions.get(p.id);
            if (!act?.targetId) return;

            // Notify visitors if their target is in jail!
            if (act.targetId === this.jailedPlayerId && p.id !== this.jailedPlayerId) {
                addNotice(p.id, "⛓️ Your target was in jail tonight!");
            }

            if (['escort', 'consort'].includes(p.roleKey) && p.id !== this.jailedPlayerId) {
                const target = this.players.get(act.targetId);

                if (target && target.id !== this.jailedPlayerId) {
                    target.isRoleblocked = true;
                    addNotice(target.id, "🚫 Someone occupied your night! You were roleblocked.");

                    if (target.roleKey === 'serial_killer') {
                        this.nightActions.delete(target.id);
                        rawAttacks.push({ targetId: p.id, attackerId: target.id, attackPower: 1, killerName: 'Serial Killer' });
                        addNotice(target.id, "🔪 You were roleblocked, so you attacked your roleblocker!");
                    }
                }
            }
        });

        // --------------------------------------------------
        // STEP 3: MASTER VISIT REGISTRATION 
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.id === this.jailedPlayerId || p.isRoleblocked) return; 
            
            const act = this.nightActions.get(p.id);
            if (!act) return;

            if (p.roleKey === 'transporter') {
                if (act.targetId1) this.recordVisit(p.id, act.targetId1);
                if (act.targetId2) this.recordVisit(p.id, act.targetId2);
            } else if (p.roleKey === 'witch') {
                if (act.targetId1) this.recordVisit(p.id, act.targetId1);
            } else if (['veteran', 'survivor'].includes(p.roleKey) || (p.roleKey === 'arsonist' && act.actionType === 'ignite') || (p.roleKey === 'doctor' && act.targetId === p.id) || (p.roleKey === 'bodyguard' && act.actionType === 'vest') || ['godfather', 'mafioso'].includes(p.roleKey)) {
                // Ignore self-actions and Mafia Killing (handled below)
            } else if (act.targetId) {
                this.recordVisit(p.id, act.targetId);
            }
        });

        // Dedicated Mafia Visit Registration (Fixes GF/Mafioso roleblock dynamics)
        let mafiaAttackerId = null;
        let mafiaTargetId = null;

        const gf = this.getAlive().find(p => p.roleKey === 'godfather' && !p.isRoleblocked && p.id !== this.jailedPlayerId);
        const mafioso = this.getAlive().find(p => p.roleKey === 'mafioso' && !p.isRoleblocked && p.id !== this.jailedPlayerId);

        if (gf) mafiaTargetId = this.nightActions.get(gf.id)?.targetId;
        if (!mafiaTargetId && mafioso) mafiaTargetId = this.nightActions.get(mafioso.id)?.targetId;

        if (mafiaTargetId) {
            if (mafioso) mafiaAttackerId = mafioso.id;
            else if (gf) mafiaAttackerId = gf.id;
        }

        if (mafiaAttackerId && mafiaTargetId) {
            this.recordVisit(mafiaAttackerId, mafiaTargetId);
        }

        // --------------------------------------------------
        // STEP 4: VESTS & VETERAN ALERTS
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.id === this.jailedPlayerId) return;
            const act = this.nightActions.get(p.id);

            if (p.roleKey === 'veteran' && act?.actionType === 'alert' && p.charges > 0) {
                p.isAlerted = true;
                p.charges--;
            }
            if ((p.roleKey === 'survivor' || p.roleKey === 'bodyguard') && act?.actionType === 'vest' && p.charges > 0) {
                p.isVested = true;
                p.charges--;
            }
        });

        // --------------------------------------------------
        // STEP 5: PROTECTIONS 
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.isRoleblocked || p.id === this.jailedPlayerId) return;
            const act = this.nightActions.get(p.id);
            if (!act?.targetId) return;

            if (p.roleKey === 'doctor') {
                const target = this.players.get(act.targetId);
                if (target) {
                    if (target.id === p.id) {
                        if (p.charges > 0) {
                            p.isHealed = true;
                            p.charges--;
                        }
                    } else if (!(target.roleKey === 'mayor' && target.isRevealedMayor)) {
                        target.isHealed = true;
                    }
                }
            }

            if (p.roleKey === 'bodyguard' && act.targetId !== p.id) {
                const target = this.players.get(act.targetId);
                if (target) target.isBGProtected = p.id;
            }

            if (p.roleKey === 'crusader' && act.targetId !== p.id) {
                const target = this.players.get(act.targetId);
                if (target) {
                    target.isCrusaderProtected = p.id;
                    const visitors = (this.visitors.get(act.targetId) || []).filter(v => v !== p.id && v !== target.id);
                    if (visitors.length > 0) {
                        const randomVisitor = visitors[Math.floor(Math.random() * visitors.length)];
                        rawAttacks.push({ targetId: randomVisitor, attackerId: p.id, attackPower: 2, killerName: 'Crusader' });
                    }
                }
            }
        });

        // --------------------------------------------------
        // STEP 6: UTILITY & DECEPTION
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.isRoleblocked || p.id === this.jailedPlayerId) return;
            const act = this.nightActions.get(p.id);
            if (!act?.targetId) return;

            if (p.roleKey === 'framer') {
                const target = this.players.get(act.targetId);
                if (target) target.isFramed = true;
            }

            if (p.roleKey === 'blackmailer') {
                this.blackmailedPlayerId = act.targetId;
                addNotice(act.targetId, "🤐 Someone blackmailed you! You cannot speak or vote during tomorrow's voting phase.");
            }

            if (p.roleKey === 'disguiser') {
                p.disguisedAs = act.targetId; // Re-tooled Disguiser logic!
            }

            if (p.roleKey === 'janitor' && p.charges > 0) {
                const target = this.players.get(act.targetId);
                if (target) target.isCleaned = true;
            }
        });

        // --------------------------------------------------
        // STEP 7: ATTACKS QUEUEING
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.isAlerted) {
                const visitors = this.visitors.get(p.id) || [];
                visitors.forEach(vId => {
                    rawAttacks.push({ targetId: vId, attackerId: p.id, attackPower: 2, killerName: 'Veteran' });
                });
            }
        });

        this.getAlive().forEach(p => {
            if (p.roleKey === 'vigilante' && p.willSuicide) {
                rawAttacks.push({ targetId: p.id, attackerId: p.id, attackPower: 3, killerName: 'Guilt' });
            }
        });

        if (this.jesterHauntTarget) {
            rawAttacks.push({ targetId: this.jesterHauntTarget, attackerId: this.jesterHaunterId, attackPower: 3, killerName: 'Jester' });
            this.jesterHauntTarget = null;
        }

        const jailor = this.getAlive().find(p => p.roleKey === 'jailor');
        if (this.isExecutionSet && this.jailedPlayerId && !jailor?.isRoleblocked && currentNightNumber >= 2) {
            rawAttacks.push({ targetId: this.jailedPlayerId, attackerId: jailor.id, attackPower: 3, killerName: 'Jailor' });
            if (jailor) {
                jailor.charges--;
                if (this.players.get(this.jailedPlayerId)?.alignment === 'Town') jailor.charges = 0;
            }
        }

        // Execute dynamic Mafia attack
        if (mafiaTargetId && mafiaAttackerId) {
            rawAttacks.push({ targetId: mafiaTargetId, attackerId: mafiaAttackerId, attackPower: 1, killerName: 'Mafia' });
        }

        const sk = this.getAlive().find(p => p.roleKey === 'serial_killer' && !p.isRoleblocked && p.id !== this.jailedPlayerId);
        if (sk) {
            const act = this.nightActions.get(sk.id);
            if (act?.targetId) {
                rawAttacks.push({ targetId: act.targetId, attackerId: sk.id, attackPower: 1, killerName: 'Serial Killer' });
            }
        }

        const ww = this.getAlive().find(p => p.roleKey === 'werewolf' && !p.isRoleblocked && p.id !== this.jailedPlayerId);
        if (ww && currentNightNumber % 2 === 0) {
            const act = this.nightActions.get(ww.id);
            if (act?.targetId) {
                rawAttacks.push({ targetId: act.targetId, attackerId: ww.id, attackPower: 2, killerName: 'Werewolf' });
                
                const visitors = (this.visitors.get(act.targetId) || []).filter(v => v !== ww.id);
                visitors.forEach(vId => {
                    rawAttacks.push({ targetId: vId, attackerId: ww.id, attackPower: 2, killerName: 'Werewolf' });
                });
            }
        }

        const vigi = this.getAlive().find(p => p.roleKey === 'vigilante' && !p.isRoleblocked && p.id !== this.jailedPlayerId);
        if (vigi && vigi.charges > 0 && currentNightNumber >= 2 && !vigi.willSuicide) {
            const act = this.nightActions.get(vigi.id);
            if (act?.targetId) {
                rawAttacks.push({ targetId: act.targetId, attackerId: vigi.id, attackPower: 1, killerName: 'Vigilante' });
                vigi.charges--;

                const target = this.players.get(act.targetId);
                if (target && target.alignment === 'Town') vigi.willSuicide = true;
            }
        }

        const arso = this.getAlive().find(p => p.roleKey === 'arsonist' && !p.isRoleblocked && p.id !== this.jailedPlayerId);
        if (arso) {
            const act = this.nightActions.get(arso.id);
            if (act?.actionType === 'ignite') {
                this.dousedPlayers.forEach(dousedId => {
                    rawAttacks.push({ targetId: dousedId, attackerId: arso.id, attackPower: 3, killerName: 'Arsonist' });
                });
                this.dousedPlayers.clear();
            } else if (act?.targetId) {
                this.dousedPlayers.add(act.targetId);
                addNotice(arso.id, "🔥 Your target was silently doused in gasoline.");
                addNotice(act.targetId, "🛢️ You were doused in gasoline!");
            }
        }

        // --------------------------------------------------
        // STEP 8: ATTACK RESOLUTION MATRIX
        // --------------------------------------------------
        const finalDeaths = [];

        rawAttacks.forEach(attack => {
            const target = this.players.get(attack.targetId);
            if (!target) return;

            if (target.isBGProtected && attack.attackPower > 0) {
                const bgId = target.isBGProtected;
                const bg = this.players.get(bgId);

                if (bg && bg.isAlive) {
                    addNotice(target.id, "🛡️ You were attacked last night, but a Bodyguard defended you!");
                    addNotice(bg.id, "🛡️ You died defending your target from an attack!");
                    
                    finalDeaths.push({ id: bg.id, killer: attack.killerName });

                    if (attack.attackerId) {
                        const attacker = this.players.get(attack.attackerId);
                        addNotice(attack.attackerId, "🛡️ You were counter-attacked by a Bodyguard!");
                        
                        let attackerDefense = attacker.baseDefense;
                        if (attacker.isVested) attackerDefense = Math.max(attackerDefense, 1);
                        if (attacker.isHealed) attackerDefense = Math.max(attackerDefense, 2);

                        if (2 > attackerDefense) {
                            finalDeaths.push({ id: attack.attackerId, killer: 'Bodyguard' });
                        }
                    }
                    return; 
                }
            }

            let defensePower = target.baseDefense;
            let vestSaved = false;

            if (target.roleKey === 'witch' && target.witchShield) defensePower = Math.max(defensePower, 1);
            if (target.isVested) { defensePower = Math.max(defensePower, 1); vestSaved = true; }
            if (target.isAlerted) defensePower = Math.max(defensePower, 2); 
            if (target.isHealed || target.isCrusaderProtected || target.id === this.jailedPlayerId) {
                defensePower = Math.max(defensePower, 2);
            }

            if (attack.attackPower > defensePower) {
                if (target.isCleaned && attack.killerName === 'Mafia') {
                    const janitor = this.getAlive().find(p => p.roleKey === 'janitor');
                    if (janitor) janitor.charges--;
                    this.cleanedDeaths.add(target.id);
                }
                finalDeaths.push({ id: target.id, killer: attack.killerName });
            } else {
                // Defensive Feedback Messages
                if (target.roleKey === 'witch' && target.witchShield) {
                    target.witchShield = false;
                    addNotice(target.id, "🔮 Your witch shield protected you from an attack!");
                } else if (target.isHealed) {
                    addNotice(target.id, "🩹 You were attacked last night, but a Doctor cured you!");
                    if (attack.attackerId) addNotice(attack.attackerId, "🩹 Your target was healed by a Doctor!");
                    
                    const doc = this.getAlive().find(p => p.roleKey === 'doctor' && this.nightActions.get(p.id)?.targetId === target.id);
                    if (doc) addNotice(doc.id, "🩹 Your target was attacked last night!");
                } else if (vestSaved && attack.attackPower <= 1) {
                    addNotice(target.id, "🛡️ You were attacked last night, but your Bulletproof Vest saved your life!");
                    if (attack.attackerId) addNotice(attack.attackerId, "🛡️ Your target was immune to your attack!");
                } else if (target.baseDefense >= attack.attackPower || target.isAlerted || target.id === this.jailedPlayerId) {
                    addNotice(target.id, "🛡️ Someone attacked you last night, but your defense was strong enough!");
                    if (attack.attackerId) addNotice(attack.attackerId, "🛡️ Your target's defense was too high!");
                }
            }
        });

        const processedDeadIds = new Set();
        const uniqueDeaths = [];
        finalDeaths.forEach(d => {
            if (!processedDeadIds.has(d.id)) {
                processedDeadIds.add(d.id);
                uniqueDeaths.push(d);
                const p = this.players.get(d.id);
                if (p) {
                    p.isAlive = false;
                    // Support Disguiser Fake Role On Death
                    if (p.roleKey === 'disguiser' && p.disguisedAs) {
                        const fakeRole = this.players.get(p.disguisedAs);
                        if (fakeRole) p.fakeDeathRoleName = fakeRole.roleName;
                    }
                }
            }
        });

        // --------------------------------------------------
        // STEP 9: INVESTIGATIVE & SPECIAL FEEDBACK (MASSIVE FIXES)
        // --------------------------------------------------
        this.getAlive().forEach(p => {
            if (p.id === this.jailedPlayerId) return;

            // --- PASSIVE ABILITIES ---
            // SPY FIX: Separated from the "Target ID" gate. Spy now perfectly reads global mafia visits.
            if (p.roleKey === 'spy' && !p.isRoleblocked) {
                const mafiaVisits = [];
                for (const [tId, visitors] of this.visitors.entries()) {
                    if (visitors.some(vId => this.players.get(vId)?.alignment === 'Mafia' && vId !== p.id)) {
                        mafiaVisits.push(this.players.get(tId)?.user.username);
                    }
                }
                addNotice(p.id, `🕵️ Spy Result: Mafia visited **${mafiaVisits.join(', ') || 'nobody'}** last night.`);
            }

            // --- TARGETED ABILITIES ---
            if (p.isRoleblocked) return;
            const act = this.nightActions.get(p.id);
            if (!act?.targetId) return;

            const target = this.players.get(act.targetId);
            if (!target) return;

            // DISGUISER FIX: Applies disguise globally to Investigator, Sheriff, and Consigliere.
            let effectiveRoleKey = target.roleKey;
            if (target.disguisedAs) {
                const fake = this.players.get(target.disguisedAs);
                if (fake) effectiveRoleKey = fake.roleKey;
            }

            if (p.roleKey === 'sheriff') {
                const isFullMoon = currentNightNumber % 2 === 0;
                // SHERIFF FIX: Detects ALL Mafia (except Godfather), SK, and WW (on full moon).
                const isMafia = ROLES[effectiveRoleKey].alignment === 'Mafia' && effectiveRoleKey !== 'godfather';
                const isSuspicious = target.isFramed || isMafia || effectiveRoleKey === 'serial_killer' || (effectiveRoleKey === 'werewolf' && isFullMoon);
                addNotice(p.id, `🔍 Investigation Result: **${target.user.username}** is **${isSuspicious ? 'Suspicious' : 'Not Suspicious'}**.`);
            }

            if (p.roleKey === 'investigator') {
                let resultGroup = ROLES[effectiveRoleKey].group;
                if (target.isFramed) resultGroup = ROLES.framer.group;
                addNotice(p.id, `🔎 Investigator Result: Your target could be: **${resultGroup}**.`);
            }

            if (p.roleKey === 'consigliere') {
                addNotice(p.id, `🕵️ Consigliere Result: **${target.user.username}** is specifically a **${ROLES[effectiveRoleKey].name}**!`);
            }

            if (p.roleKey === 'tracker') {
                // TRACKER FIX: Now queries the master visit map, allowing Tracker to see double visits (Transporter) or overridden targets (Witch).
                const visitedIds = [];
                for (const [visitedId, visitors] of this.visitors.entries()) {
                    if (visitors.includes(target.id)) visitedIds.push(visitedId);
                }
                if (visitedIds.length > 0) {
                    const names = visitedIds.map(id => this.players.get(id)?.user.username).join(', ');
                    addNotice(p.id, `🐾 Tracker Result: **${target.user.username}** visited **${names}** last night.`);
                } else {
                    addNotice(p.id, `🐾 Tracker Result: **${target.user.username}** did not visit anyone last night.`);
                }
            }

            if (p.roleKey === 'lookout') {
                const visitors = (this.visitors.get(target.id) || []).filter(vId => vId !== p.id);
                if (visitors.length === 0) {
                    addNotice(p.id, `👀 Lookout Result: Nobody visited **${target.user.username}** tonight.`);
                } else {
                    const names = visitors.map(vId => this.players.get(vId)?.user.username).join(', ');
                    addNotice(p.id, `👀 Lookout Result: **${target.user.username}** was visited by: **${names}**.`);
                }
            }
        });

        // Executioner Transformation Check
        this.players.forEach(p => {
            if (p.isAlive && p.roleKey === 'executioner' && p.targetExeId) {
                const target = this.players.get(p.targetExeId);
                if (target && !target.isAlive) {
                    p.roleKey = 'jester';
                    p.roleName = 'Jester';
                    p.alignment = 'Neutral';
                    addNotice(p.id, "🤡 Your target died! You have transformed into a Jester.");
                }
            }
        });

        this.jailedPlayerId = null;
        this.jailorInteraction = null;
        this.prisonerInteraction = null;

        // Morning Annoucements
        let msg = `## ☀️ Day ${this.dayNumber}\n`;
        if (!uniqueDeaths.length) {
            msg += "✨ A peaceful night! Nobody died.\n";
        } else {
            uniqueDeaths.forEach(d => {
                const deadPlayer = this.players.get(d.id);
                if (this.cleanedDeaths.has(deadPlayer.id)) {
                    msg += `💀 **${deadPlayer.user.username}** died last night!\n🧹 *Their role and Last Will were cleaned by a Janitor!*\n\n`;
                } else {
                    // Pulls fakeRoleName if Disguiser used their ability
                    const deadRoleName = deadPlayer.fakeDeathRoleName ? deadPlayer.fakeDeathRoleName : deadPlayer.roleName;
                    msg += `💀 **${deadPlayer.user.username}** was killed by **${d.killer}**! Role: **${deadRoleName.toUpperCase()}**\n`;
                    if (deadPlayer.will && deadPlayer.will.trim().length > 0) {
                        msg += `📜 **Last Will:**\n> ${deadPlayer.will.replace(/\n/g, '\n> ')}\n\n`;
                    } else {
                        msg += `📜 **Last Will:** *We could not find a Last Will.*\n\n`;
                    }
                }
            });
        }

        const dayRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('tos_view_role').setLabel('📜 My Role').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('tos_write_will').setLabel('✍️ Last Will').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('tos_night_results').setLabel('📩 View Night Results').setStyle(ButtonStyle.Primary)
        );

        await this.channel.send({ content: msg, components: [dayRow] });

        if (!this.checkWin()) {
            this.startDayVoting();
        }
    }

    getVotingPayload(timeLeft) {
        const alive = this.getAlive();
        
        let totalVotingPower = 0;
        alive.forEach(p => {
            totalVotingPower += (p.roleKey === 'mayor' && p.isRevealedMayor) ? 3 : 1;
        });

        const majority = Math.floor(totalVotingPower / 2) + 1;

        let content = `## ⚖️ Voting Phase — Day ${this.dayNumber}\n`;
        content += `⏳ **Time Remaining:** ${timeLeft}s | **Majority Weight Needed:** ${majority}\n\n`;
        content += `**📜 Alive Players & Votes:**\n`;

        alive.forEach((p, index) => {
            let totalVotesOnPlayer = 0;
            const voterNames = [];

            for (const [voterId, targetId] of this.votes.entries()) {
                if (targetId === p.id) {
                    const voter = this.players.get(voterId);
                    const weight = (voter?.roleKey === 'mayor' && voter?.isRevealedMayor) ? 3 : 1;
                    totalVotesOnPlayer += weight;
                    voterNames.push(`${voter.user.username}${weight > 1 ? ' (x3)' : ''}`);
                }
            }

            const votersFormatted = totalVotesOnPlayer > 0 ? ` *(Voted by: ${voterNames.join(', ')})*` : '';
            const mayorTag = (p.roleKey === 'mayor' && p.isRevealedMayor) ? ' 👑 [REVEALED MAYOR]' : '';
            const bmTag = (p.id === this.blackmailedPlayerId) ? ' 🤐 [BLACKMAILED]' : '';

            content += `${index + 1}. **${p.user.username}**${mayorTag}${bmTag} — **${totalVotesOnPlayer}** vote(s)${votersFormatted}\n`;
        });

        let skipWeight = 0;
        const skipVoterNames = [];
        for (const [voterId, targetId] of this.votes.entries()) {
            if (targetId === 'skip') {
                const voter = this.players.get(voterId);
                const weight = (voter?.roleKey === 'mayor' && voter?.isRevealedMayor) ? 3 : 1;
                skipWeight += weight;
                skipVoterNames.push(`${voter.user.username}${weight > 1 ? ' (x3)' : ''}`);
            }
        }

        if (skipWeight > 0) {
            content += `\n⏭️ **Skip Vote:** **${skipWeight}** vote(s) *(Voted by: ${skipVoterNames.join(', ')})*\n`;
        }

        const selectOptions = alive.map(p => ({ label: p.user.username, value: p.id }));
        selectOptions.push({ label: '⏭️ Skip Vote', value: 'skip' });

        const row1 = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder().setCustomId('tos_vote').setPlaceholder('Choose a player to put on trial...').addOptions(selectOptions)
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('tos_view_role').setLabel('📜 My Role').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('tos_write_will').setLabel('✍️ Last Will').setStyle(ButtonStyle.Secondary)
        );

        const jailor = alive.find(p => p.roleKey === 'jailor');
        if (jailor) {
            row2.addComponents(
                new ButtonBuilder().setCustomId('tos_jailor_day_menu').setLabel('🔒 Jail Target (Jailor)').setStyle(ButtonStyle.Primary)
            );
        }

        const mayor = alive.find(p => p.roleKey === 'mayor' && !p.isRevealedMayor);
        if (mayor) {
            row2.addComponents(
                new ButtonBuilder().setCustomId('tos_mayor_reveal').setLabel('👑 Reveal as Mayor').setStyle(ButtonStyle.Danger)
            );
        }

        return { content, components: [row1, row2] };
    }

    async startDayVoting() {
        this.phase = 'VOTING';
        this.votes.clear();

        await this.startCountdown({
            durationSeconds: 45,
            getPayloadFn: (timeLeft) => this.getVotingPayload(timeLeft),
            onCompleteFn: () => this.startNight()
        });
    }

    async startDefense(targetId) {
        this.phase = 'DEFENSE';
        this.accusedId = targetId;
        const accused = this.players.get(targetId);

        const getPayload = (timeLeft) => ({
            content: `## 🏛️ Defense Phase — Day ${this.dayNumber}\n` +
                     `⚖️ **<@${accused.id}>** has been voted onto the defense stand!\n` +
                     `⏳ **Time Remaining:** ${timeLeft}s\n\n` +
                     `💬 **${accused.user.username}**, state your defense to the town now!`
        });

        await this.startCountdown({
            durationSeconds: 20,
            getPayloadFn: getPayload,
            onCompleteFn: () => this.startJudgment()
        });
    }

    async startJudgment() {
        this.phase = 'JUDGMENT';
        this.judgmentVotes.clear();
        const accused = this.players.get(this.accusedId);

        const getPayload = (timeLeft) => {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('tos_judgment_guilty').setLabel('🔴 Guilty').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('tos_judgment_innocent').setLabel('🟢 Innocent').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('tos_judgment_abstain').setLabel('⚪ Abstain').setStyle(ButtonStyle.Secondary)
            );

            return {
                content: `## ⚖️ Judgment Phase — Day ${this.dayNumber}\n` +
                         `Is **${accused.user.username}** Guilty or Innocent?\n` +
                         `⏳ **Time Remaining:** ${timeLeft}s\n\n` +
                         `Click a button below to cast your secret verdict! *(Default: Abstain)*`,
                components: [row]
            };
        };

        await this.startCountdown({
            durationSeconds: 20,
            getPayloadFn: getPayload,
            onCompleteFn: () => this.resolveJudgment()
        });
    }

    async resolveJudgment() {
        this.phase = 'PROCESSING';
        const accused = this.players.get(this.accusedId);
        const aliveVoters = this.getAlive().filter(p => p.id !== this.accusedId);

        aliveVoters.forEach(p => {
            if (!this.judgmentVotes.has(p.id)) {
                this.judgmentVotes.set(p.id, 'abstain');
            }
        });

        const guiltyVoters = [];
        const innocentVoters = [];
        const abstainVoters = [];

        this.judgmentVotes.forEach((vote, vId) => {
            const p = this.players.get(vId);
            if (!p || !p.isAlive) return;

            if (vote === 'guilty') guiltyVoters.push(p);
            else if (vote === 'innocent') innocentVoters.push(p);
            else abstainVoters.push(p);
        });

        const guiltyCount = guiltyVoters.length;
        const innocentCount = innocentVoters.length;

        let resultMsg = `## 📜 Verdict for ${accused.user.username}\n` +
                        `🔴 **Guilty (${guiltyCount}):** ${guiltyVoters.map(p => p.user.username).join(', ') || 'None'}\n` +
                        `🟢 **Innocent (${innocentCount}):** ${innocentVoters.map(p => p.user.username).join(', ') || 'None'}\n` +
                        `⚪ **Abstained (${abstainVoters.length}):** ${abstainVoters.map(p => p.user.username).join(', ') || 'None'}\n\n`;

        if (guiltyCount > innocentCount) {
            accused.isAlive = false;
            resultMsg += `⚖️ **The Town has decided to lynch ${accused.user.username}!**\n`;
            resultMsg += `💀 Their role was **${accused.roleName.toUpperCase()}**.\n`;

            if (accused.will && accused.will.trim().length > 0) {
                resultMsg += `📜 **Last Will:**\n> ${accused.will.replace(/\n/g, '\n> ')}\n`;
            } else {
                resultMsg += `📜 **Last Will:** *We could not find a Last Will.*\n`;
            }

            if (accused.roleKey === 'jester') {
                this.jesterHaunterId = accused.id;

                const eligible = [...guiltyVoters, ...abstainVoters].filter(p => p.isAlive);
                this.jesterEligibleTargets = eligible.map(p => p.id);

                resultMsg += `\n🤡 **THE JESTER HAS BEEN LYNCHED!**\n` +
                             `👻 Jester will haunt someone tonight from those who voted **Guilty** or **Abstained**! *(Innocent voters are safe!)*`;
            }

            this.getAlive().forEach(p => {
                if (p.roleKey === 'executioner' && p.targetExeId === accused.id) {
                    resultMsg += `\n🎯 **THE EXECUTIONER HAS SUCCESSFULLY LYNCHED THEIR TARGET!**`;
                }
            });

            await this.channel.send(resultMsg);

            if (!this.checkWin()) {
                this.startNight();
            }
        } else {
            resultMsg += `✨ **The Town has decided to pardon ${accused.user.username}!**`;
            await this.channel.send(resultMsg);

            if (!this.checkWin()) {
                this.startDayVoting();
            }
        }
    }

    checkWin() {
        const alive = this.getAlive();
        const mafia = alive.filter(p => p.alignment === 'Mafia').length;
        const town = alive.filter(p => p.alignment === 'Town').length;
        const nk = alive.filter(p => ['serial_killer', 'arsonist', 'werewolf'].includes(p.roleKey)).length;

        if (mafia === 0 && nk === 0) {
            this.channel.send("🎉 **TOWN WINS!** All evil threats have been eliminated.");
            this.endGame();
            return true;
        } else if (mafia >= (town + nk) && nk === 0) {
            this.channel.send("🔴 **MAFIA WINS!** Mafia has reached parity and controls voting power.");
            this.endGame();
            return true;
        } else if (nk >= 1 && town === 0 && mafia === 0) {
            this.channel.send("🔪 **NEUTRAL KILLING WINS!** Only the killer remains!");
            this.endGame();
            return true;
        }
        return false;
    }

    // ==========================================
    // EMBED CHAT BUILDERS
    // ==========================================

    getJailChatPayload(isJailor) {
        const prisoner = this.players.get(this.jailedPlayerId);
        const prisonerName = prisoner ? prisoner.user.username : 'Unknown';

        const embed = new EmbedBuilder()
            .setTitle(isJailor ? `🔒 Jailor View — Jailed Target: ${prisonerName}` : `⛓️ Prisoner View — You are in Jail!`)
            .setColor(isJailor ? 0x9B59B6 : 0xE74C3C)
            .setDescription(
                this.jailChatLogs.length > 0 
                    ? this.jailChatLogs.join('\n\n')
                    : '*No messages in Jail Cell Chat yet. Click "💬 Send Message" below to talk!*'
            )
            .setFooter({ text: 'Tip: Use "🔄 Refresh" inside this window to view new messages.' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('tos_jail_msg_btn').setLabel('💬 Send Message').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('tos_jail_refresh_btn').setLabel('🔄 Refresh').setStyle(ButtonStyle.Secondary)
        );

        if (isJailor) {
            const jailor = this.getAlive().find(p => p.roleKey === 'jailor');
            const execsLeft = jailor ? jailor.charges : 0;
            const isNight1 = this.dayNumber === 1;

            const execBtn = new ButtonBuilder()
                .setCustomId('tos_jail_exec_btn')
                .setStyle(this.isExecutionSet ? ButtonStyle.Danger : ButtonStyle.Secondary);

            if (isNight1) {
                execBtn.setLabel('🔒 Execute (Locked N1)').setDisabled(true);
            } else if (execsLeft <= 0) {
                execBtn.setLabel('❌ No Executions Left').setDisabled(true);
            } else {
                execBtn.setLabel(this.isExecutionSet ? '⚔️ Execution: ON' : '🛡️ Execution: OFF');
            }

            row.addComponents(execBtn);
        }

        return {
            embeds: [embed],
            components: [row],
            flags: MessageFlags.Ephemeral
        };
    }

    getMafiaChatPayload() {
        const embed = new EmbedBuilder()
            .setTitle('🕵️ Mafia Secret Chat')
            .setColor(0xED4245)
            .setDescription(
                this.mafiaChatLogs.length > 0
                    ? this.mafiaChatLogs.join('\n\n')
                    : '*No messages in Mafia Chat yet. Click "💬 Send Message" below to talk!*'
            )
            .setFooter({ text: 'Tip: Use "🔄 Refresh" inside this window to view new messages.' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('tos_mafia_msg_btn').setLabel('💬 Send Message').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('tos_mafia_refresh_btn').setLabel('🔄 Refresh').setStyle(ButtonStyle.Secondary)
        );

        return {
            embeds: [embed],
            components: [row],
            flags: MessageFlags.Ephemeral
        };
    }

    async broadcastJailChat() {
        const update = async (interaction, isJailor) => {
            if (!interaction) return;
            try {
                const payload = this.getJailChatPayload(isJailor);
                if (interaction.replied || interaction.deferred) {
                    await interaction.editReply(payload);
                } else {
                    await interaction.reply(payload);
                }
            } catch (e) {}
        };

        if (this.jailorInteraction) await update(this.jailorInteraction, true);
        if (this.prisonerInteraction) await update(this.prisonerInteraction, false);
    }

    // ==========================================
    // INTERACTION ROUTER
    // ==========================================

    async handleInteraction(interaction) {
        if (this.processedInteractions.has(interaction.id)) return;
        this.processedInteractions.add(interaction.id);

        if (this.processedInteractions.size > 200) {
            const firstItem = this.processedInteractions.values().next().value;
            this.processedInteractions.delete(firstItem);
        }

        const userId = interaction.user.id;
        const player = this.players.get(userId);

        if (!player) {
            return this.safeReply(interaction, { content: "❌ You are not a player in this game!", flags: MessageFlags.Ephemeral });
        }

        // --- 1. VIEW ROLE ---
        if (interaction.customId === 'tos_view_role') {
            let roleMsg = `📜 **Role:** ${player.roleName.toUpperCase()}\n` +
                          `🛡️ **Alignment:** ${player.alignment}\n` +
                          `❤️ **Status:** ${player.isAlive ? 'Alive' : 'Dead'}\n`;

            if (this.jailedPlayerId === userId && this.phase === 'NIGHT') {
                roleMsg += `\n⛓️ **NOTICE:** You are jailed tonight! Open Jail Chat to speak with the Jailor.`;
            }

            if (player.charges > 0) {
                roleMsg += `\n⚡ **Ability Charges Left:** ${player.charges}`;
            }

            if (player.roleKey === 'executioner' && player.targetExeId) {
                const target = this.players.get(player.targetExeId);
                roleMsg += `\n🎯 **Your Target to Lynch:** ${target ? target.user.username : 'Unknown'}`;
            }

            if (player.alignment === 'Mafia') {
                const mafiaList = this.getAlive()
                    .filter(p => p.alignment === 'Mafia')
                    .map(p => `<@${p.id}> (${p.roleName})`)
                    .join(', ');
                roleMsg += `\n🕵️ **Mafia Teammates:** ${mafiaList}`;
            }

            return this.safeReply(interaction, { content: roleMsg, flags: MessageFlags.Ephemeral });
        }

        // --- 2. WRITE / EDIT LAST WILL ---
        if (interaction.customId === 'tos_write_will') {
            const modal = new ModalBuilder()
                .setCustomId('modal_write_will')
                .setTitle('✍️ Edit Your Last Will');

            const willInput = new TextInputBuilder()
                .setCustomId('will_text')
                .setLabel('Your Last Will (Revealed upon death)')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Write role claims, findings, or notes here...')
                .setRequired(false);

            if (player.will) {
                willInput.setValue(player.will);
            }

            modal.addComponents(new ActionRowBuilder().addComponents(willInput));

            try {
                return await interaction.showModal(modal);
            } catch (e) {}
        }

        if (interaction.isModalSubmit() && interaction.customId === 'modal_write_will') {
            const text = interaction.fields.getTextInputValue('will_text').trim();
            player.will = text;

            const preview = text ? `> ${text.replace(/\n/g, '\n> ')}` : '*Will is currently empty.*';
            return this.safeReply(interaction, { content: `✅ **Last Will Updated!**\n\n${preview}`, flags: MessageFlags.Ephemeral });
        }

        // --- 3. VIEW NIGHT RESULTS ---
        if (interaction.customId === 'tos_night_results') {
            const notices = this.playerNotices.get(userId) || [];
            const text = notices.length > 0 
                ? `📩 **Your Night Results:**\n` + notices.join('\n')
                : `📩 **Your Night Results:** Nothing special happened to you.`;
            
            return this.safeReply(interaction, { content: text, flags: MessageFlags.Ephemeral });
        }

        // --- 4. MAYOR REVEAL ACTION ---
        if (interaction.customId === 'tos_mayor_reveal') {
            if (player.roleKey !== 'mayor' || !player.isAlive || player.isRevealedMayor) {
                return this.safeReply(interaction, { content: "❌ You cannot reveal as Mayor!", flags: MessageFlags.Ephemeral });
            }

            player.isRevealedMayor = true;
            await this.channel.send(`👑 **${player.user.username}** has officially revealed themselves as the **MAYOR**! Their vote now counts as 3 votes!`);

            if (this.currentPhaseMsg && this.phase === 'VOTING') {
                const remaining = Math.max(0, Math.ceil((this.phaseEndTime - Date.now()) / 1000));
                try {
                    await this.currentPhaseMsg.edit(this.getVotingPayload(remaining));
                } catch (e) {}
            }
            return this.safeReply(interaction, { content: "👑 You have revealed yourself as the Mayor!", flags: MessageFlags.Ephemeral });
        }

        // --- 5. JAILOR DAY ACTION MENU ---
        if (interaction.customId === 'tos_jailor_day_menu') {
            if (player.roleKey !== 'jailor' || !player.isAlive) {
                return this.safeReply(interaction, { content: "❌ Only the living Jailor can use this action!", flags: MessageFlags.Ephemeral });
            }

            const aliveTargets = this.getAlive().filter(p => p.id !== userId);
            const opts = aliveTargets.map(p => ({ label: p.user.username, value: p.id }));

            const row = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId('tos_jailor_day_select').setPlaceholder('Select player to jail tonight...').addOptions(opts)
            );

            return this.safeReply(interaction, { content: '🔒 **Jailor Day Action:** Choose a player to Jail for the upcoming night:', components: [row], flags: MessageFlags.Ephemeral });
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_jailor_day_select') {
            if (player.roleKey !== 'jailor' || !player.isAlive) return;

            this.jailedPlayerId = interaction.values[0];
            const prisoner = this.players.get(this.jailedPlayerId);
            return this.safeReply(interaction, { content: `🔒 You have chosen to Jail **${prisoner.user.username}** tonight!`, flags: MessageFlags.Ephemeral });
        }

        // --- 6. NIGHT ACTION MENU GENERATOR ---
        if (interaction.customId === 'tos_night_action_menu') {
            if (this.phase !== 'NIGHT') {
                return this.safeReply(interaction, { content: "⚠️ Night actions can only be set during the Night phase!", flags: MessageFlags.Ephemeral });
            }

            if (userId === this.jesterHaunterId && !player.isAlive) {
                if (this.jesterEligibleTargets.length === 0) {
                    return this.safeReply(interaction, { content: "🤡 No eligible Guilty/Abstain targets to haunt.", flags: MessageFlags.Ephemeral });
                }

                const opts = this.jesterEligibleTargets.map(id => ({
                    label: this.players.get(id)?.user.username || 'Unknown',
                    value: id
                }));

                const row = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_jester_haunt_select').setPlaceholder('Select target to haunt...').addOptions(opts)
                );

                return this.safeReply(interaction, { content: '🤡 **Jester Haunt:** Select a player who voted **Guilty** or **Abstained** to haunt tonight:', components: [row], flags: MessageFlags.Ephemeral });
            }

            if (!player.isAlive) {
                return this.safeReply(interaction, { content: "👻 Dead players cannot take actions.", flags: MessageFlags.Ephemeral });
            }

            if (this.jailedPlayerId === userId) {
                return this.safeReply(interaction, { content: "⛓️ **You are jailed!** You cannot perform night actions tonight. Use **Jail Chat** to speak with the Jailor.", flags: MessageFlags.Ephemeral });
            }

            if (player.roleKey === 'jailor') {
                return this.safeReply(interaction, { content: "🔒 As Jailor, you jailed your target during the day. Access **Jail Chat** to speak with them or toggle execution!", flags: MessageFlags.Ephemeral });
            }

            let targetablePlayers = this.getAlive().filter(p => p.id !== userId);
            if (player.alignment === 'Mafia') {
                targetablePlayers = targetablePlayers.filter(p => p.alignment !== 'Mafia');
            }

            if (targetablePlayers.length === 0 && !['veteran', 'survivor', 'arsonist'].includes(player.roleKey)) {
                return this.safeReply(interaction, { content: "❌ No valid targets available for your action tonight.", flags: MessageFlags.Ephemeral });
            }

            const selectOpts = targetablePlayers.map(p => ({ label: p.user.username, value: p.id }));
            const rows = [];

            // Standard Single Targeted Ability Dropdowns
            if (['sheriff', 'investigator', 'lookout', 'spy', 'tracker', 'crusader', 'bodyguard', 'escort', 'consort', 'consigliere', 'framer', 'blackmailer', 'disguiser', 'serial_killer', 'mafioso', 'godfather', 'vigilante', 'werewolf'].includes(player.roleKey)) {
                if (player.roleKey === 'vigilante' && (this.dayNumber === 1 || player.willSuicide || player.charges <= 0)) {
                    return this.safeReply(interaction, { content: "❌ You cannot shoot tonight!", flags: MessageFlags.Ephemeral });
                }
                if (player.roleKey === 'werewolf' && this.dayNumber % 2 !== 0) {
                    return this.safeReply(interaction, { content: "🌕 Werewolves can only attack on Full Moon nights (Even nights: Night 2, Night 4, etc.)!", flags: MessageFlags.Ephemeral });
                }

                rows.push(new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_night_action_select').setPlaceholder(`Select target for ${player.roleName}...`).addOptions(selectOpts)
                ));
            }

            // Doctor Ability Options
            if (player.roleKey === 'doctor') {
                const docOpts = [...selectOpts];
                if (player.charges > 0) docOpts.unshift({ label: '🩹 Self Heal (1-Use)', value: player.id });
                rows.push(new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_night_action_select').setPlaceholder('Select target to Heal...').addOptions(docOpts)
                ));
            }

            // Transporter Options
            if (player.roleKey === 'transporter') {
                const allAliveOpts = this.getAlive().map(p => ({ label: p.user.username, value: p.id }));
                rows.push(new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_transporter_select').setPlaceholder('Select 2 players to transport/swap...').setMinValues(2).setMaxValues(2).addOptions(allAliveOpts)
                ));
            }

            // Witch Options
            if (player.roleKey === 'witch') {
                const allAliveOpts = this.getAlive().map(p => ({ label: p.user.username, value: p.id }));
                rows.push(new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_witch_select').setPlaceholder('Select 2: 1st Controlled, 2nd Target...').setMinValues(2).setMaxValues(2).addOptions(allAliveOpts)
                ));
            }

            if (player.roleKey === 'janitor') {
                if (player.charges <= 0) return this.safeReply(interaction, { content: "❌ You have no cleans left!", flags: MessageFlags.Ephemeral });
                rows.push(new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tos_night_action_select').setPlaceholder(`Clean Target (${player.charges} cleans left)...`).addOptions(selectOpts)
                ));
            }

            if (player.roleKey === 'arsonist') {
                if (selectOpts.length > 0) {
                    rows.push(new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder().setCustomId('tos_night_action_select').setPlaceholder('Select player to Douse...').addOptions(selectOpts)
                    ));
                }
                rows.push(new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('tos_arso_ignite').setLabel('🔥 Ignite All Doused Targets').setStyle(ButtonStyle.Danger)
                ));
            }

            // Self Toggle Buttons
            if (player.roleKey === 'veteran') {
                if (player.charges <= 0) return this.safeReply(interaction, { content: "❌ You have no alerts remaining!", flags: MessageFlags.Ephemeral });
                rows.push(new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('tos_vet_alert').setLabel(`🚨 Go on Alert (${player.charges} left)`).setStyle(ButtonStyle.Danger)
                ));
            }

            if (player.roleKey === 'survivor' || player.roleKey === 'bodyguard') {
                if (player.charges <= 0) return this.safeReply(interaction, { content: "❌ You have no vests remaining!", flags: MessageFlags.Ephemeral });
                rows.push(new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('tos_self_vest').setLabel(`🛡️ Put on Bulletproof Vest (${player.charges} left)`).setStyle(ButtonStyle.Primary)
                ));
            }

            if (rows.length === 0) {
                return this.safeReply(interaction, { content: "ℹ️ Your role has no active night ability.", flags: MessageFlags.Ephemeral });
            }

            return this.safeReply(interaction, { content: `🌙 **${player.roleName} Ability Menu:** Choose your action for tonight:`, components: rows, flags: MessageFlags.Ephemeral });
        }

        // --- 7. HANDLE NIGHT BUTTON ACTIONS ---
        if (interaction.customId === 'tos_vet_alert') {
            this.nightActions.set(userId, { actionType: 'alert' });
            return this.safeReply(interaction, { content: "🚨 You decided to go on Alert tonight!", flags: MessageFlags.Ephemeral });
        }

        if (interaction.customId === 'tos_self_vest') {
            this.nightActions.set(userId, { actionType: 'vest' });
            return this.safeReply(interaction, { content: "🛡️ You decided to put on a Bulletproof Vest tonight!", flags: MessageFlags.Ephemeral });
        }

        if (interaction.customId === 'tos_arso_ignite') {
            this.nightActions.set(userId, { actionType: 'ignite' });
            return this.safeReply(interaction, { content: "🔥 You decided to Ignite all doused targets tonight!", flags: MessageFlags.Ephemeral });
        }

        // --- 8. SELECT TRANSPORTER / WITCH TARGETS ---
        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_transporter_select') {
            const [targetId1, targetId2] = interaction.values;
            const p1 = this.players.get(targetId1);
            const p2 = this.players.get(targetId2);

            this.nightActions.set(userId, { actionType: 'transport', targetId1, targetId2 });
            return this.safeReply(interaction, { content: `🚗 You chose to swap **${p1.user.username}** and **${p2.user.username}** tonight!`, flags: MessageFlags.Ephemeral });
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_witch_select') {
            const [targetId1, targetId2] = interaction.values;
            const p1 = this.players.get(targetId1);
            const p2 = this.players.get(targetId2);

            this.nightActions.set(userId, { actionType: 'control', targetId1, targetId2 });
            return this.safeReply(interaction, { content: `🔮 You chose to control **${p1.user.username}** into **${p2.user.username}** tonight!`, flags: MessageFlags.Ephemeral });
        }

        // --- 9. SELECT JESTER HAUNT TARGET ---
        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_jester_haunt_select') {
            if (userId !== this.jesterHaunterId) return;

            this.jesterHauntTarget = interaction.values[0];
            const hauntedPlayer = this.players.get(this.jesterHauntTarget);
            return this.safeReply(interaction, { content: `👻 You have chosen to haunt **${hauntedPlayer.user.username}** tonight!`, flags: MessageFlags.Ephemeral });
        }

        // --- 10. SELECT TARGET (STANDARD NIGHT ROLES) ---
        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_night_action_select') {
            const targetId = interaction.values[0];
            const target = this.players.get(targetId);

            if (player.alignment === 'Mafia' && target && target.alignment === 'Mafia') {
                return this.safeReply(interaction, { content: "❌ You cannot target a fellow Mafia member!", flags: MessageFlags.Ephemeral });
            }

            this.nightActions.set(userId, { targetId, actionType: 'target' });
            return this.safeReply(interaction, { content: `✅ Target set to **${target.user.username}**.`, flags: MessageFlags.Ephemeral });
        }

        // --- 11. MAFIA CHAT DISPLAY ---
        if (interaction.customId === 'tos_mafia_chat_menu' || interaction.customId === 'tos_mafia_refresh_btn') {
            if (player.alignment !== 'Mafia' || !player.isAlive) {
                return this.safeReply(interaction, { content: "❌ Only living Mafia members can access Mafia Chat!", flags: MessageFlags.Ephemeral });
            }

            const payload = this.getMafiaChatPayload();

            try {
                if (interaction.customId === 'tos_mafia_refresh_btn') {
                    return await interaction.update(payload);
                } else {
                    return await this.safeReply(interaction, payload);
                }
            } catch (e) {}
        }

        // --- 12. MAFIA MESSAGE MODAL ---
        if (interaction.customId === 'tos_mafia_msg_btn') {
            const modal = new ModalBuilder().setCustomId('modal_mafia_send').setTitle('Mafia Secret Chat');
            modal.addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('msg').setLabel('Message to Mafia').setStyle(TextInputStyle.Paragraph)
            ));
            try {
                return await interaction.showModal(modal);
            } catch (e) {}
        }

        if (interaction.isModalSubmit() && interaction.customId === 'modal_mafia_send') {
            const text = interaction.fields.getTextInputValue('msg').trim();
            if (!text) return;

            this.mafiaChatLogs.push(`**[${player.roleName.toUpperCase()}] ${player.user.username}:** ${text}`);
            
            try {
                await interaction.deferUpdate();
                await interaction.editReply(this.getMafiaChatPayload());
            } catch (e) {}
            return;
        }

        // --- 13. JAIL CHAT DISPLAY ---
        if (interaction.customId === 'tos_jail_chat_menu' || interaction.customId === 'tos_jail_refresh_btn') {
            const isJailor = player.roleKey === 'jailor';
            const isPrisoner = player.id === this.jailedPlayerId;

            if ((!isJailor && !isPrisoner) || !player.isAlive) {
                return this.safeReply(interaction, { content: "❌ You are not in jail nor are you the Jailor!", flags: MessageFlags.Ephemeral });
            }

            if (isJailor) {
                this.jailorInteraction = interaction;
            } else {
                this.prisonerInteraction = interaction;
            }

            const payload = this.getJailChatPayload(isJailor);

            try {
                if (interaction.customId === 'tos_jail_refresh_btn') {
                    return await interaction.update(payload);
                } else {
                    return await this.safeReply(interaction, payload);
                }
            } catch (e) {}
        }

        // --- 14. JAIL MESSAGE MODAL ---
        if (interaction.customId === 'tos_jail_msg_btn') {
            const modal = new ModalBuilder().setCustomId('modal_jail_send').setTitle('Jail Cell Chat');
            modal.addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('msg').setLabel('Message').setStyle(TextInputStyle.Paragraph)
            ));
            try {
                return await interaction.showModal(modal);
            } catch (e) {}
        }

        if (interaction.isModalSubmit() && interaction.customId === 'modal_jail_send') {
            const text = interaction.fields.getTextInputValue('msg').trim();
            if (!text) return;

            const isJailor = player.roleKey === 'jailor';

            if (isJailor) {
                this.jailChatLogs.push(`**Jailor:** ${text}`);
                this.jailorInteraction = interaction;
            } else {
                this.jailChatLogs.push(`**${player.user.username}:** ${text}`);
                this.prisonerInteraction = interaction;
            }

            try {
                await interaction.deferUpdate();
            } catch (e) {}

            await this.broadcastJailChat();
            return;
        }

        // --- 15. JAIL EXECUTION TOGGLE ---
        if (interaction.customId === 'tos_jail_exec_btn') {
            if (player.roleKey !== 'jailor') return;

            if (this.dayNumber < 2) {
                return this.safeReply(interaction, { content: '⚠️ The Jailor cannot execute on Night 1! You must wait until Night 2.', flags: MessageFlags.Ephemeral });
            }

            if (player.charges <= 0) {
                return this.safeReply(interaction, { content: '❌ You have no executions remaining!', flags: MessageFlags.Ephemeral });
            }

            this.isExecutionSet = !this.isExecutionSet;
            this.jailorInteraction = interaction;

            try {
                await interaction.deferUpdate();
            } catch (e) {}

            await this.broadcastJailChat();
            return;
        }

        // --- 16. DAY VOTING ---
        if (interaction.isStringSelectMenu() && interaction.customId === 'tos_vote') {
            if (this.phase !== 'VOTING') {
                return this.safeReply(interaction, { content: "⚠️ Voting is not active right now!", flags: MessageFlags.Ephemeral });
            }

            if (userId === this.blackmailedPlayerId) {
                return this.safeReply(interaction, { content: "🤐 You were blackmailed! You cannot vote today.", flags: MessageFlags.Ephemeral });
            }

            const targetId = interaction.values[0];
            this.votes.set(userId, targetId);

            await this.safeReply(interaction, { content: `🗳️ Vote registered.`, flags: MessageFlags.Ephemeral });

            if (this.currentPhaseMsg) {
                const remaining = Math.max(0, Math.ceil((this.phaseEndTime - Date.now()) / 1000));
                try {
                    await this.currentPhaseMsg.edit(this.getVotingPayload(remaining));
                } catch (e) {}
            }

            let targetVoteWeight = 0;
            for (const [voterId, votedTarget] of this.votes.entries()) {
                if (votedTarget === targetId) {
                    const voter = this.players.get(voterId);
                    targetVoteWeight += (voter?.roleKey === 'mayor' && voter?.isRevealedMayor) ? 3 : 1;
                }
            }

            let totalVotingPower = 0;
            this.getAlive().forEach(p => {
                totalVotingPower += (p.roleKey === 'mayor' && p.isRevealedMayor) ? 3 : 1;
            });

            const majority = Math.floor(totalVotingPower / 2) + 1;

            if (targetId !== 'skip' && targetVoteWeight >= majority) {
                if (this.phase !== 'VOTING') return;
                this.phase = 'PROCESSING';
                this.clearPhaseTimer();

                this.startDefense(targetId);
            }
        }

        // --- 17. JUDGMENT VOTING ---
        if (interaction.customId.startsWith('tos_judgment_')) {
            if (this.phase !== 'JUDGMENT') {
                return this.safeReply(interaction, { content: "⚠️ Judgment voting is not active right now!", flags: MessageFlags.Ephemeral });
            }

            if (!player.isAlive) {
                return this.safeReply(interaction, { content: "👻 Dead players cannot vote in judgment!", flags: MessageFlags.Ephemeral });
            }

            if (userId === this.accusedId) {
                return this.safeReply(interaction, { content: "❌ You cannot vote on your own trial!", flags: MessageFlags.Ephemeral });
            }

            const voteType = interaction.customId.replace('tos_judgment_', '');
            this.judgmentVotes.set(userId, voteType);

            return this.safeReply(interaction, { content: `🗳️ You voted **${voteType.toUpperCase()}**.`, flags: MessageFlags.Ephemeral });
        }
    }
}

module.exports = TownOfSalem;