import { lib, game, get, ui, _status } from "../../../noname.js";
import { shiptypeskills } from "./shiptypeskills.js";

const _qhEnv = { get, game, lib, ui, _status };
const globalskills = {
    _qianghuazhuang_used: { charlotte: true },
    _yuanhang: {
        name: "远航", "prompt2": "当你有摸牌标记时,你失去手牌后能摸1张牌,然后失去1个摸牌标记,自己回合暂时+1标记上限,每名角色回合开始时回复1个标记,标记上限x个,可在强化中提升X值。", intro: { marktext: "摸牌", content: function (player, mark) { ; var a = player.countMark('_yuanhang_mopai'); return '手牌较少时,失去手牌可以摸一张牌,还可以摸' + a + '次,其他角色回合开始时会回复一个标记'; }, },
        group: ["_yuanhang_mopai", "_yuanhang_kaishi", "_yuanhang_bingsimopai", "_yuanhang_dietogain"],
        mod: {
            maxHandcard: function (player, num) {
                if (lib.config.extension_舰R牌将__yuanhang === false) return num;
                var a = 0;
                //if (player.hasSkill('qiantingss')) { var a = a + 1 };
                if (player.hp < player.maxHp) { a += (1) };
                if (get.mode() == 'boss' && player.hp <= 0) { a += (1) };
                return (num + a);
            },
        },
        trigger: { global: "phaseBefore", player: "enterGame", },
        forced: true,
        priority: -1,
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__yuanhang === false) return false;
            return (event.name != 'phase' || game.phaseNumber == 0) && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
        },
        content: function () {
            let mode = get.mode();
            if (player.identity == 'zhu' && mode === "identity") { player.changeHujia(1); };
        },
        intro: { content: function () { return get.translation('_yuanhang' + '_info'); }, },
        subSkill: {
            mopai: {
                name: "远航摸牌", frequent: true,
                trigger: { player: "loseAfter", global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"], },
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__yuanhang === false) return false;
                    var d = (player.getHandcardLimit() / 2);//, a = 0;
                    //if (player == _status.currentPhase) { a += (1) };
                    if (player.countCards('h') >= d) return false;
                    var evt = event.getl(player);
                    if (!player.countMark('_yuanhang_mopai')) return false;
                    return evt && evt.player == player && evt.hs && evt.hs.length > 0 && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
                },
                content: function () { player.draw(1); player.removeMark('_yuanhang_mopai'); },
                sub: true,
            },
            kaishi: {
                name: '远航回合开始时', forced: true, silent: true,
                trigger: { global: 'phaseBegin' },
                filter() { return lib.config.extension_舰R牌将__yuanhang !== false; },
                content() {
                    const cap = player.countMark('mopaiup') + (trigger.player === player ? 1 : 0);
                    player.setMark('_yuanhang_mopai', Math.min(cap, player.countMark('_yuanhang_mopai') + 1));
                },
                sub: true,
            },
            dietogain: {
                name: "远航死后给牌", trigger: { player: ["dieAfter"], },
                direct: true,
                forceDie: true,
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__yuanhang === false) return false;
                    if (event.name == 'die') return get.mode() === 'identity' && ['zhong', 'fan', 'nei'].includes(player.identity);
                    return player.isAlive() && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
                },
                content: function () {
                    'step 0'
                    event.count = trigger.num || 1;
                    'step 1'
                    event.count--;//让优势方有一轮的挑战,因为第二轮对手就因为过牌量下降而失去威胁。
                    player.chooseTarget('远航：令一名存活角色摸' + (player.identity === 'zhong' ? 2 : 1) + '张牌', function (card, player, target) { return target.isIn(); }).set('yuanhangSource', trigger.source).set('ai', function (target) {
                        var att = get.attitude(_status.event.player, target);
                        if (target == _status.event.yuanhangSource) att *= 0.35; if (target.hasSkill('zhanliebb')) att *= 1.05;
                        return att
                    });
                    'step 2'
                    if (result.bool) {
                        var target = result.targets[0]; event.target = target; player.logSkill('_yuanhang_dietogain', target);
                        //if(target==trigger.source){target.draw(Math.max(1,player.maxHp))}else
                        target.draw(player.identity === 'zhong' ? 2 : 1);
                        //if (player.identity == 'nei') { target.gain(game.createCard('shan'), 'gain2'); };
                        //if (player.identity == 'fan') { target.draw(1); };
                    } else event.finish();
                },
                sub: true,
            },
            bingsimopai: {
                name: "濒死摸牌",
                //usable: 2,
                fixed: true,
                mark: false,
                trigger: { player: "changeHp", },
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__yuanhang === false) return false;
                    return player.hp <= 0 && event.num < 0 && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
                },
                "prompt2": function (event, player) {
                    return '当你进入濒死状态时,你可以摸一张牌,<br>若血量上限大于2,你须失去一点体力上限,改为摸两张牌。'
                },
                content: function () {
                    if (player.maxHp <= 2) {
                        player.draw(1);
                    } else if (player.maxHp > 2) {
                        player.loseMaxHp(1);
                        player.draw(2);
                    }
                },
                sub: true,
            },
        },

    },
    _jianzaochuan: {
        name: "建造",
        prompt: function (event, player) {
            if (event.parent.name == 'phaseUse') {
                return '1.出牌阶段,<br>你可以弃置3张不同花色的牌,提升一点血量上限与强化上限。';
            }
        },
        limited: false,
        complexCard: true,
        enable: "phaseUse",
        position: "hejs",
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__jianzaochuan === false) return false;
            // 获取当前强化信息
            var totalLevels = 0;
            var keys = ['mopaiup', 'jinengup', 'wuqiup', 'useshaup', 'jidongup', 'shoupaiup'];
            for (var i = 0; i < keys.length; i++) {
                totalLevels += player.countMark(keys[i]);
            }
            // 检查是否有进行过至少一次强化
            if (totalLevels === 0) return false;
            // 每局游戏限一次,且需要至少3张手牌或装备
            if (!player.hasMark('_jianzaochuan')) {
                return (player.countCards('hejs') >= 3);
            }

            return false;
        },
        selectCard: function (event, player) {
            return 3;
        },
        filterCard: function (card) {
            var suit = get.suit(card);
            for (var i = 0; i < ui.selected.cards.length; i++) {
                if (get.suit(ui.selected.cards[i]) == suit) return false;
            }
            return true;
        },
        check: function (card) {
            // 统一走付款方案评价：判定区牌优先弃、溢出位更愿弃、保留最后闪桃。
            // 技能回调经引擎重编译后不能访问本文件模块闭包，改为从 lib.skill 取回评价器。
            var skillDef = lib.skill && lib.skill._jianzaochuan;
            if (skillDef && skillDef.cardCheck) return skillDef.cardCheck(get.player(), card);
            return 6 - get.value(card);
        },
        content: function () {
            'step 0'
            // 添加建造标记,增加1点建造等级
            var currentBuildLevel = player.countMark('_jianzaochuan') || 0;
            player.addMark('_jianzaochuan', 1);

            // 增加血量上限
            player.gainMaxHp(1);

            game.log(player, '发动了建造技能,提升1点血量上限和强化上限');

            'step 1'
            // 弃置卡牌
            if (event.cards && event.cards.length > 0) {
                player.discard(event.cards);
            }
        },
        ai: {
            //save: true,
            expose: 0,
            threaten: 0,
            order: 2,
            result: {
                player: function (player) {
                    // 统一走付款方案评价：上限/血量收益 - 三张不同花色付款风险成本。
                    // 技能回调经引擎重编译后不能访问本文件模块闭包，改为从 lib.skill 取回评价器。
                    var skillDef = lib.skill && lib.skill._jianzaochuan;
                    if (skillDef && skillDef.plan) {
                        var plan = skillDef.plan(player);
                        return plan ? plan.score : 0;
                    }
                    return 0;
                }
            }
        },
        mark: true,
        intro: {
            content: function () {
                return '已建造提升体力上限';
            }
        },
        /* AI 决策只读接口：plan(player) → {score} 建造净收益评估 */
        plan: function (player) { return globalskills._qianghuazhuang.aiPlanner.jianzaoPlan(_qhEnv, player); },
        cardCheck: function (player, card) { return globalskills._qianghuazhuang.aiPlanner.jianzaoCardCheck(_qhEnv, player, card); },
    },
    /* _jianzaochuan: {
        name: "建造",
        prompt: function (event, player) {//<br>或弃置三张牌,回复一点血量。或弃置四张牌,回复两点体力,两个改动的测试结果是过于强悍.
            if (event.parent.name == 'phaseUse') { return '1.出牌阶段,<br>你可以弃置3张不同花色的牌,提升一点血量上限。' }; //if (event.type == 'dying') { return "2.当你濒死时,<br>你可以弃置4张不同花色的牌,回复一点体力。" };
        }, limited: false, complexCard: true,
        enable: "chooseToUse", position: "hejs",
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__jianzaochuan === false) return false;
            if (lib.config.extension_舰R牌将__qianghuazhuang) {
                var info = lib.skill._qianghuazhuang.getInfo(player); var a = info[0] + info[1] + info[2] + info[3] + info[4] + info[5]
            } else { var a = 1 };
            if (event.parent.name == 'phaseUse' && (a) > 0 && !player.hasMark('_jianzaochuan')) { return (player.countCards('hejs') >= 2) && a && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai')); } return false;//没有建造标记时才能建造,即主动建造上限1次,
        },
        selectCard: function (event, player) {
            var event = _status.event;
            return [3, 3];
        },
        filterCard: function (card) {
            var suit = get.suit(card);
            for (var i = 0; i < ui.selected.cards.length; i++) {
                if (get.suit(ui.selected.cards[i]) == suit) return false;
            }
            return true;
        },
        check: function (card) {
            var player = get.player(); var event = _status.event; var huifu = player.countCards('h', 'jiu') + player.countCards('h', 'tao');
            if (player != event.dying && (player.hp < player.maxHp) && (player.countCards('h') > 4 || !player.hasMark('_jianzaochuan'))) return 11 - get.value(card);
            if (player.hp <= 0 && (huifu < (-player.hp + 1) || !player.hasMark('_jianzaochuan'))) return 15 - get.value(card);
        },
        content: function () {
            player.addMark('_jianzaochuan');
            //game.log(event.parent.name, event.cards);
            if (event.cards.length < 3) { player.gainMaxHp(1); }; if (event.cards.length > 2) { player.gainMaxHp(1); }; if (event.cards.length > 3) { player.recover(); };
        },
        ai: {
            save: true, expose: 0, threaten: 0, order: 2,
            result: {
                player: function (player) {
                    var huifu = player.countCards('h', 'jiu') + player.countCards('h', 'tao');
                    if (player.hp <= 0 && (huifu < (-player.hp + 1) || !player.hasMark('_jianzaochuan'))) return 6;
                    if ((player.hp < player.maxHp) && (player.countCards('h') > 4)) { return 6; };
                    return 0;
                },
            },
        },
        mark: false,
        intro: {
            content: function () { return get.translation('建造的次数,用于提升升级上限。'); },
        },
    }, */
    _qianghuazhuang: {
        name: "强化装备",
        prompt: "每回合限一次,你可以弃置最多四张牌（或使用存储的经验）获得强化点数。<br>每2点强化点数可升级一次技能,二级需要3点。<br>升级时可以选择多个不同技能,每个技能每回合只能升一次。<br><b>建造</b>后技能等级上限提升至2级。<br>未使用的点数会存储为经验供下次使用。",
        mark: true,
        discard: false, // 技能手动处理弃牌
        lose: false,
        intro: {
            marktext: "装备",
            content: function (storage, player) {
                var map = {
                    mopaiup: '用一摸一',
                    jinengup: '技能升级',
                    wuqiup: '出杀距离',
                    useshaup: '攻击次数',
                    jidongup: '被杀距离',
                    shoupaiup: '手牌上限',
                    Expup: '经验'
                };
                var str = '<div class="text center">';
                str += '<span class=greentext>' + map.mopaiup + ':' + player.countMark('mopaiup') + '<br>' +
                    map.jinengup + ':' + player.countMark('jinengup') + '</span><br>';
                str += '<span class=firetext>出杀距离:-' + player.countMark('wuqiup') + '<br>' +
                    map.useshaup + ':' + player.countMark('useshaup') + '</span><br>';
                str += '<span class=thundertext>被杀距离:+' + player.countMark('jidongup') + '<br>' +
                    map.shoupaiup + ':' + player.countMark('shoupaiup') + '<br>' +
                    map.Expup + ':' + player.countMark('Expup') + '</span>';
                str += '</div>';
                return str;
            }
        },
        mod: {
            attackFrom: function (from, to, distance) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return distance;
                return distance - from.countMark('wuqiup');
            },
            attackTo: function (from, to, distance) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return distance;
                return distance + to.countMark('jidongup');
            },
            cardUsable: function (card, player, num) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return num;
                if (card.name == 'sha') return num + player.countMark('useshaup');
            },
            maxHandcard: function (player, num) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return num;
                return num + player.countMark('shoupaiup');
            }
        },
        enable: "phaseUse",
        usable: 1,
        init: function (player) {
            // 移除 storage 初始化逻辑,直接操作 mark
            // 确保所有标记都有初始值（0）,避免 undefined
            var keys = ['mopaiup', 'jinengup', 'wuqiup', 'useshaup', 'jidongup', 'shoupaiup', 'Expup'];
            for (var key of keys) {
                if (player.countMark(key) === undefined) {
                    player.addMark(key, 0);
                }
            }
            // _jianzaochuan 单独处理
            if (player.countMark('_jianzaochuan') === undefined) {
                player.addMark('_jianzaochuan', 0);
            }
        },
        getInfo: function (player) {
            // 直接返回 mark 中的值,不再依赖 storage
            return {
                mopaiup: player.countMark('mopaiup'),
                jinengup: player.countMark('jinengup'),
                wuqiup: player.countMark('wuqiup'),
                useshaup: player.countMark('useshaup'),
                jidongup: player.countMark('jidongup'),
                shoupaiup: player.countMark('shoupaiup'),
                Expup: player.countMark('Expup'),
                _jianzaochuan: player.countMark('_jianzaochuan') || 0
            };
        },
        /* ===== AI 决策只读接口（测试可包装采样，不改行为） =====
         * plan(player)        → 完整付款方案 {net,k,pay[],points,used,leftover,upgrades[],overflowBefore}
         * getPlan(player)     → plan 的 JSON 化快照（去 Card 引用，可序列化）
         * paymentScore(player,mark,payCards?,event?) → 单项升级在付款集下的净收益
         * 均由本技能的 aiPlanner 提供，仅读、不改规则。 */
        plan: function (player) { return globalskills._qianghuazhuang.aiPlanner.skillPlan(_qhEnv, player); },
        getPlan: function (player) { return globalskills._qianghuazhuang.aiPlanner.planSnapshot(_qhEnv, player); },
        paymentScore: function (player, mark, payCards, event) {
            return globalskills._qianghuazhuang.aiPlanner.paymentScore(_qhEnv, player, mark, payCards, event);
        },
        resolvePayCards: function (event) { return globalskills._qianghuazhuang.aiPlanner.resolvePayCards(event); },
        cardCheck: function (player, card, event) { return globalskills._qianghuazhuang.aiPlanner.cardCheck(_qhEnv, player, card, event); },
        /**
         * 复杂评估的统一入口（测试/调试用）：
         *  evaluate(player, {payCards?, event?, mode:'plan'|'button'|'skill'}) → 方案/按钮净收益/发动意愿
         *  resetCache()  → 清空 shared WeakMap（跨局测试隔离用）
         */
        _qianghuazhuang_evaluate: function (player, opts) {
            opts = opts || {};
            const ev = opts.event || _status.event;
            switch (opts.mode) {
                case 'button': return globalskills._qianghuazhuang.aiPlanner.buttonScore(_qhEnv, player, opts.mark, ev);
                case 'skill': return globalskills._qianghuazhuang.aiPlanner.skillResult(_qhEnv, player, ev);
                default: return globalskills._qianghuazhuang.aiPlanner.skillPlan(_qhEnv, player);
            }
        },
        _qianghuazhuang_resetCache: function () { globalskills._qianghuazhuang.aiPlanner._resetSharedCache(); },
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__qianghuazhuang === false) return false;
            if (player.hasSkill("guzhuyizhi2") || player.hasSkill('_qianghuazhuang_used')) return false;

            var currentExp = player.countMark('Expup');
            var hasUpgrade = false;
            var keys = ['mopaiup', 'jinengup', 'wuqiup', 'useshaup', 'jidongup', 'shoupaiup'];
            var buildLevel = player.countMark('_jianzaochuan') + 1;

            for (var i = 0; i < keys.length; i++) {
                var key = keys[i];
                var currentLv = player.countMark(key);
                if (currentLv < 2 && currentLv < buildLevel) {
                    hasUpgrade = true;
                    break;
                }
            }

            var maxCards = Math.min(player.countCards('h'), 4);
            if (maxCards + currentExp >= 2 && hasUpgrade) return true;

            return false;
        },
        filterCard: function (card) {
            return true;
        },
        position: "h",
        selectCard: function () {
            var player = get.player();
            var currentExp = player.countMark('Expup');
            var minCards = Math.max(0, 2 - currentExp);
            var maxCards = Math.min(4, player.countCards('h'));
            return [minCards, maxCards];
        },
        check: function (card) {
            // 统一走付款方案评价：方案内牌按付款顺序给正分，方案外/关键牌给负分。
            // 技能回调经引擎重编译后不能访问本文件模块闭包，改为从 lib.skill 取回评价器。
            var skillDef = lib.skill && lib.skill._qianghuazhuang;
            if (skillDef && skillDef.cardCheck) return skillDef.cardCheck(get.player(), card, _status.event);
            return 6 - get.value(card);
        },
        content: function () {
            'step 0'
            var player = get.player(); // 补充缺失的 player 定义
            var currentExp = player.countMark('Expup');
            var gainedExp = event.cards ? event.cards.length : 0;
            var totalPoints = currentExp + gainedExp;

            // 关键修复：先将弃牌获得的经验加到标记上,这样客户端的 filterButton 就能通过 countMark 获取到正确的总点数
            if (gainedExp > 0) {
                player.addMark('Expup', gainedExp);
            }

            // 保存变量供后续步骤使用
            event.gainedExp = gainedExp;
            event.totalPoints = totalPoints;

            var buildLevel = player.countMark('_jianzaochuan') + 1;
            var upgradeConfig = [{
                mark: 'mopaiup',
                name: '后勤保障',
                desc: '用一摸一标记上限提升,手牌少于手牌上限一半时,失去手牌会摸一张牌。',
                cost: function (lv) {
                    return lv + 2;
                }
            },
            {
                mark: 'jinengup',
                name: '技能升级',
                desc: '强化各类技能效果（重巡-降低必中攻击限制(杀/黑牌/任意牌)、轻巡-增加无效群体锦囊牌范围(1/2/3)、航母-降低万箭齐发限制(黑桃与梅花/黑桃与梅花与红桃/任意牌);<br>战列舰-增加防护范围(普通杀造成的伤害/普通杀造成的伤害和火属性伤害/普通杀造成的伤害和属性伤害),导驱-增加射程(2/3/4)降低导弹条件（武器/装备/任意牌）、潜艇-降低雷杀条件(红桃/红桃或黑桃/红桃或黑桃或方块);<br>驱逐-增加回避概率(0.25/0.33/0.50)、军辅-增加存牌上限(1/2/3)、要塞-增加血量上限（0/1/2））。',
                cost: function (lv) {
                    return lv + 2;
                },
                ban: player.hasSkill("shixiangquanneng")
            },
            {
                mark: 'wuqiup',
                name: '射程升级',
                desc: '增加出杀攻击距离。',
                cost: function (lv) {
                    return lv + 2;
                }
            },
            {
                mark: 'useshaup',
                name: '速射炮管',
                desc: '增加出杀次数上限。',
                cost: function (lv) {
                    return lv + 2;
                }
            },
            {
                mark: 'jidongup',
                name: '改良推进器',
                desc: '增加防御距离（被杀距离）。',
                cost: function (lv) {
                    return lv + 2;
                }
            },
            {
                mark: 'shoupaiup',
                name: '物流运输',
                desc: '增加手牌上限。',
                cost: function (lv) {
                    return lv + 2;
                }
            }
            ];

            var choiceList = [];
            // 存储可用升级配置供服务端后续校验,注意这里不传给 filterButton
            event.upgradeConfigMap = {};

            for (var i = 0; i < upgradeConfig.length; i++) {
                var item = upgradeConfig[i];
                if (item.ban) continue;

                var currentLv = player.countMark(item.mark);
                var cost = item.cost(currentLv);

                event.upgradeConfigMap[item.mark] = item;

                if (currentLv < 2 && currentLv < buildLevel && totalPoints >= cost) {
                    choiceList.push([
                        item.mark,
                        item.name + ' (消耗' + cost + '点)<br>当前:' + currentLv + '→' + (currentLv + 1) + '级<br>' + item.desc
                    ]);
                }
            }

            choiceList.push(['store_only', '<b>仅存储经验</b><br>不进行任何升级,将所有' + totalPoints + '点存储为经验。']);
            event.choiceList = choiceList;

            if (choiceList.length <= 1) { // 只有存储选项
                game.log(player, '没有可升级的技能,存储了', totalPoints, '点经验');
                if (event.gainedExp > 0) player.discard(event.cards);
                player.addTempSkill('_qianghuazhuang_used', { global: 'phaseAfter' });
                event.finish();
                return;
            }

            // 计算最多可选数量,用于 selectButton
            var maxSelectable = 0;
            var tempPoints = totalPoints;
            // 简易估算,假设最小消耗为2
            maxSelectable = Math.floor(tempPoints / 2);
            maxSelectable = Math.min(2, Math.max(1, maxSelectable));

            player.chooseButton([
                '将手牌转化为强化点数强化以下能力；取消将返还卡牌,未使用完的点数将保留。<br>强化上限默认为1,发动建造技能后提高。<br>一级强化需要2点,二级强化需要3点强化点数。<br>鼠标滚轮或下拉查看所有选项。',
                [event.choiceList, 'textbutton'],
            ]).set('filterButton', function (button) {
                // --- 客户端安全代码区域 ---
                var player = _status.event.player;
                // 直接读取已同步的标记,获取真实总点数
                var totalPoints = player.countMark('Expup');
                var selectedButtons = ui.selected.buttons || [];
                var totalCost = 0;

                // 简易版 Cost 计算函数,不依赖外部闭包
                var getCost = function (mk) {
                    var lv = player.countMark(mk);
                    return lv + 2;
                };

                // 计算已选消耗
                for (var i = 0; i < selectedButtons.length; i++) {
                    var mark = selectedButtons[i].link || selectedButtons[i];
                    if (mark === 'store_only') continue;
                    totalCost += getCost(mark);
                }

                // 逻辑处理
                var currentLink = button.link;

                // 互斥逻辑
                if (currentLink === 'store_only') {
                    for (var i = 0; i < selectedButtons.length; i++) {
                        if ((selectedButtons[i].link || selectedButtons[i]) !== 'store_only') return false;
                    }
                    return true;
                }
                for (var i = 0; i < selectedButtons.length; i++) {
                    if ((selectedButtons[i].link || selectedButtons[i]) === 'store_only') return false;
                }

                // 允许取消勾选
                for (var i = 0; i < selectedButtons.length; i++) {
                    if ((selectedButtons[i].link || selectedButtons[i]) === currentLink) return true;
                }

                // 检查余额
                if (totalCost + getCost(currentLink) <= totalPoints) {
                    return true;
                }
                return false;

            }).set('ai', function (button) {
                // 统一走付款方案评价：按「付款后局面」评估升级的净增收益
                // （边际收益 - 费用×经验机会成本）；付款牌取自此事件的 skill 链 event.cards，
                // 牌在确认选择前尚未弃置，Expup 标记已含本次付款点数。
                // 注意：技能函数会被引擎 parsex 重编译，不能引用本文件模块闭包，必须经 lib.skill 取回评价器。
                var skillDef = lib.skill && lib.skill._qianghuazhuang;
                if (skillDef && skillDef.paymentScore) return skillDef.paymentScore(_status.event.player, button.link, undefined, _status.event);
                return button.link === 'store_only' ? 0.01 : 0;
            }).set('selectButton', [0, maxSelectable]);

            'step 1'
            var selected = [];
            if (result && result.bool && result.links) {
                selected = result.links;
            } else {
                // 玩家点击了取消
                // 还原状态：扣除掉刚才临时加上的 gainedExp
                if (event.gainedExp > 0) {
                    player.removeMark('Expup', event.gainedExp);
                }
                game.log(player, '取消了强化,返还了经验和卡牌');
                return;
            }

            player.addTempSkill('_qianghuazhuang_used', { global: 'phaseAfter' });
            // 处理弃牌（如果不取消,牌就真的弃掉了）
            if (event.gainedExp > 0) {
                player.discard(event.cards);
            }

            if (selected.includes('store_only')) {
                game.log(player, '存储了', event.totalPoints, '点经验');
                // Expup 已经是满的,无需操作
            } else {
                var usedPoints = 0;
                var upgraded = [];

                for (var i = 0; i < selected.length; i++) {
                    var mark = selected[i];
                    var item = event.upgradeConfigMap[mark];

                    if (item) {
                        // 服务端再次校验消耗
                        var currentLv = player.countMark(mark);
                        var cost = item.cost(currentLv);

                        if (event.totalPoints - usedPoints >= cost) {
                            player.addMark(mark, 1);
                            usedPoints += cost;
                            upgraded.push(item.name);
                            game.log(player, '强化了', item.name, '（消耗', cost, '点）');
                        }
                    }
                }

                // 扣除已消耗的点数
                // 当前 player 身上的 Expup 是 totalPoints,需要减去 usedPoints
                if (usedPoints > 0) {
                    player.removeMark('Expup', usedPoints);
                }

                var remainingPoints = event.totalPoints - usedPoints;
                if (remainingPoints > 0 && upgraded.length > 0) {
                    game.log(player, '剩余', remainingPoints, '点存储为经验');
                }
            }

            // 移除 storage 更新逻辑,所有数据已通过 mark 存储
        },
        ai: {
            order: 3,
            result: {
                player: function (player) {
                    // 统一走付款方案评价：最优付款方案的升级净增收益，
                    // 保留生存/行动底线；允许不强化，纯存经验仅在手牌溢出时发动。
                    // 技能回调经引擎重编译后不能访问本文件模块闭包，改为从 lib.skill 取回评价器。
                    var skillDef = lib.skill && lib.skill._qianghuazhuang;
                    if (skillDef && skillDef._qianghuazhuang_evaluate) {
                        return skillDef._qianghuazhuang_evaluate(player, { mode: 'skill' });
                    }
                    return 0;
                }
            }
        },
        // 强化与建造共用付款成本；保留 env 注入供独立策略测试。
        aiPlanner: (() => {
            const EXP_PT = 0.6;            // 每点强化经验的机会成本（≈半张低值手牌）
            const STORE_PT_VALUE = 0.45;   // 结算时剩余经验点的折现价值（存款，略低于即期）
            const OVERFLOW_DISCOUNT = 0.12; // 溢出位付款成本系数（反正回合结束要弃）
            const ACTIVATE_MIN = 0.4;      // 发动净收益门槛

            const UPGRADE_MARKS = ['mopaiup', 'jinengup', 'wuqiup', 'useshaup', 'jidongup', 'shoupaiup'];

            /* ================= 基础工具（全部容错、可 mock） ================= */

            function G(env) { return env.get; }

            function eachPlayer(env, fn) {
                const game = env.game;
                try {
                    if (game && Array.isArray(game.players)) {
                        for (const p of game.players) fn(p);
                        return;
                    }
                } catch (e) { /* fallthrough */ }
                try {
                    if (game && game.filterPlayer) {
                        const list = game.filterPlayer();
                        for (const p of list) fn(p);
                    }
                } catch (e) { /* ignore */ }
            }

            function countPlayers(env, pred) {
                let n = 0;
                eachPlayer(env, p => { try { if (pred(p)) n++; } catch (e) {} });
                return n;
            }

            function hasPlayer(env, pred) {
                let f = false;
                eachPlayer(env, p => { try { if (!f && pred(p)) f = true; } catch (e) {} });
                return f;
            }

            function eachCard(env, player, pos, fn) {
                try {
                    const cs = player.getCards(pos);
                    if (cs) for (const c of cs) fn(c);
                } catch (e) { /* ignore */ }
            }

            function countMark(player, mark) {
                try { return (player.countMark && player.countMark(mark)) || 0; } catch (e) { return 0; }
            }

            function hasSkill(player, s) {
                try { return !!(player.hasSkill && player.hasSkill(s)); } catch (e) { return false; }
            }

            function cardName(c) { return (c && c.name) || ''; }

            function safeValue(env, card) {
                try {
                    const v = G(env).value(card);
                    return (typeof v === 'number' && !isNaN(v)) ? v : 3;
                } catch (e) { return 3; }
            }
            function safeSuit(env, card) {
                try { return G(env).suit(card) || ''; } catch (e) { return ''; }
            }
            function safeColor(env, card) {
                try { return G(env).color(card) || ''; } catch (e) { return ''; }
            }
            function safeType(env, card) {
                try { return G(env).type(card) || ''; } catch (e) { return ''; }
            }
            function safeSubtype(env, card) {
                try { return G(env).subtype(card) || ''; } catch (e) { return ''; }
            }
            function safeNature(env, card) {
                try { return G(env).nature(card) || ''; } catch (e) { return ''; }
            }
            function safePos(env, card) {
                try { return G(env).position(card) || 'h'; } catch (e) { return 'h'; }
            }
            function safeDist(env, from, to, method) {
                try {
                    const d = G(env).distance(from, to, method);
                    return (typeof d === 'number' && !isNaN(d)) ? d : 99;
                } catch (e) { return 99; }
            }
            function attackRange(env, player) {
                try {
                    if (player.getAttackRange) {
                        const r = player.getAttackRange();
                        if (typeof r === 'number' && r > 0) return r;
                    }
                } catch (e) { /* ignore */ }
                return 1;
            }
            function handLimit(env, player) {
                try {
                    if (player.getHandcardLimit) {
                        const l = player.getHandcardLimit();
                        if (typeof l === 'number') return l;
                    }
                } catch (e) { /* ignore */ }
                return player.maxHandcard || player.maxHp || 3;
            }
            function attitude(env, a, b) {
                try {
                    const v = G(env).attitude(a, b);
                    return (typeof v === 'number') ? v : 0;
                } catch (e) { return 0; }
            }
            function countCardsSafe(player, pos, pred) {
                try {
                    if (!player.countCards) return 0;
                    return pred ? player.countCards(pos, pred) : player.countCards(pos);
                } catch (e) { return 0; }
            }
            function shaUsedThisTurn(player) {
                try {
                    if (!player.getHistory) return 0;
                    return player.getHistory('useCard', evt =>
                        evt.card && evt.card.name === 'sha' && (!evt.isPhaseUsing || evt.isPhaseUsing())).length;
                } catch (e) { return 0; }
            }

            /* ================= 手牌统计 / 局面上下文 ================= */

            /**
             * 统计一组手牌的构成。
             * @returns {{total:number, sha:number, shan:number, tao:number, jiu:number,
             *            wuxie:number, trick:number, equip:number, usable:number}}
             */
            function handStats(env, player, cards) {
                const s = { total: cards.length, sha: 0, shan: 0, tao: 0, jiu: 0, wuxie: 0, trick: 0, equip: 0, usable: 0 };
                for (const c of cards) {
                    const n = cardName(c);
                    if (n === 'sha') s.sha++;
                    else if (n === 'shan') s.shan++;
                    else if (n === 'tao') s.tao++;
                    else if (n === 'jiu') s.jiu++;
                    else if (n === 'wuxie') s.wuxie++;
                    const t = safeType(env, c);
                    if (t === 'trick') s.trick++;
                    else if (t === 'equip') s.equip++;
                    try { if (player.hasUseTarget && player.hasUseTarget(c)) s.usable++; } catch (e) { /* ignore */ }
                }
                return s;
            }

            /* ================= 局面上下文（两层缓存） ================= */

            /**
             * 全局不变量缓存：敌我态度、射程、威胁、技能适配基线等「同一次技能发动内不变」的量。
             * 用 WeakMap 按 event 对象缓存；同一 chooseButton 的多个按钮 / 同一 planPayment 的多个 k 值共享一份。
             * 失效 = event 对象生命周期（chooseButton 一次发动一个 event；planPayment 内部共享）。
             * 绝不跨 event 缓存含手牌的结论（stats/handAfter/paySet 仍每付款集增量算）。
             */
            let _sharedCacheRef = new WeakMap();
            /** 清空 shared 缓存（测试隔离用；正常游戏不需要——WeakMap 随 event 对象 GC）。 */
            function _resetSharedCache() { _sharedCacheRef = new WeakMap(); }

            /**
             * 取/建本次发动的全局不变量快照。
             * @param {object} env
             * @param {object} player
             * @param {object|null} cacheKey  事件对象（chooseButton 的 _status.event 或 planPayment 自建帧）；
             *                                null/undefined → 不缓存（一次性调用）
             */
            function buildShared(env, player, cacheKey) {
                if (cacheKey != null && typeof cacheKey === 'object') {
                    const hit = _sharedCacheRef.get(cacheKey);
                    if (hit && hit.player === player) return hit;
                }
                const enemiesInRange = countPlayers(env, cur =>
                    cur !== player && attitude(env, player, cur) < 0 && cur.inRange && cur.inRange(player));
                const enemiesTotal = countPlayers(env, cur => cur !== player && attitude(env, player, cur) < 0);
                const hasTargetInRange = hasPlayer(env, cur =>
                    cur !== player && attitude(env, player, cur) < 0 && player.inRange && player.inRange(cur));
                const shaUsed = shaUsedThisTurn(player);
                const shaLimit = 1 + countMark(player, 'useshaup');
                const judgeThreat = countCardsSafe(player, 'j') > 0;
                const trickThreat = hasPlayer(env, cur =>
                    cur !== player && attitude(env, player, cur) < 0 &&
                    countCardsSafe(cur, 'h', c => safeType(env, c) === 'trick') > 0);
                const teamHasDamage = hasPlayer(env, cur =>
                    cur !== player && attitude(env, player, cur) > 0 &&
                    (hasSkill(cur, 'kaimuhangkong') || hasSkill(cur, 'zhongxunca') ||
                        hasSkill(cur, 'fanjiandaodan') || hasSkill(cur, 'kaimuleiji')));

                /* —— jinengup 各分支的全局量（与付款集无关，一次算好）—— */
                const trickPressure = hasSkill(player, 'fangkongdaodan') ? countPlayers(env, cur =>
                    cur !== player && attitude(env, player, cur) < 0 &&
                    countCardsSafe(cur, 'h', c => safeType(env, c) == 'trick') > 0) : 0;
                const supportNeed = hasSkill(player, 'junfu') ? countPlayers(env, cur =>
                    cur !== player && attitude(env, player, cur) > 0 &&
                    (cur.hp <= 2 || countCardsSafe(cur, 'h') <= cur.hp)) : 0;
                const fangkong2NewProtected = (lv) => {   // fangkong2 的 lv→lv+1 新增保护人数
                    if (!hasSkill(player, 'fangkong2')) return 0;
                    const beforeRange = hasSkill(player, 'duikongfangyu') ? 5 : 1 + 2 * lv;
                    const afterRange = hasSkill(player, 'duikongfangyu') ? 5 : 1 + 2 * (lv + 1);
                    return countPlayers(env, cur =>
                        cur !== player && attitude(env, player, cur) > 0 &&
                        safeDist(env, player, cur) > beforeRange &&
                        safeDist(env, player, cur) <= afterRange);
                };
                const armorPressureByLv = {};  // zhuangjiafh 按等级算一次敌人手牌属性压力
                const zhuangjiafhPressure = (lv) => {
                    if (armorPressureByLv[lv] !== undefined) return armorPressureByLv[lv];
                    const n = countPlayers(env, cur =>
                        cur !== player && attitude(env, player, cur) < 0 &&
                        countCardsSafe(cur, 'h', card => {
                            if (lv <= 0) return safeNature(env, card) == 'fire';
                            if (lv == 1) { const na = safeNature(env, card); return !!na && na != 'fire'; }
                            return false;
                        }) > 0);
                    armorPressureByLv[lv] = n;
                    return n;
                };
                // 敌我攻击范围快照（wuqiup/jidongup 增量用）
                const playerRange = attackRange(env, player);
                const enemyRanges = [];      // [{player, range, dist, inMyRange, outOfMyRangeBy1...}]
                eachPlayer(env, t => {
                    if (t === player || attitude(env, player, t) >= 0) return;
                    const d = safeDist(env, player, t, 'attack');
                    const er = attackRange(env, t);
                    enemyRanges.push({ t, d, er, canHitMe: d <= er, wouldMissAfterPlus1: d + 1 > er });
                });
                // 敌我效果查询（jinengup 的 getEnemyEffectInfo 底表）—— 按 card 名+属性缓存
                const effectCache = new Map();
                const enemyEffectInfo = function (card, nature, ignoreRange) {
                    const ck = (card && card.name || '') + '|' + (nature || '') + '|' + (ignoreRange ? 1 : 0);
                    const hit = effectCache.get(ck);
                    if (hit) return hit;
                    const info = { total: 0, best: 0, weak: 0 };
                    eachPlayer(env, target => {
                        if (target === player || attitude(env, player, target) >= 0) return;
                        try {
                            if (!ignoreRange && player.canUse && !player.canUse(card, target, false)) return;
                        } catch (e) { return; }
                        let effect = 0;
                        try {
                            effect = nature ? G(env).damageEffect(target, player, player, nature)
                                : G(env).effect(target, card, player, player);
                        } catch (e) { /* ignore */ }
                        if (effect > 0) {
                            info.total += effect;
                            info.best = Math.max(info.best, effect);
                            if (target.hp <= 1 || countCardsSafe(target, 'h') === 0) info.weak++;
                        }
                    });
                    effectCache.set(ck, info);
                    return info;
                };
                // damageEffect 专用（不带 nature）—— 导弹回退路径用，缓存在 enemyEffectInfo 同一 Map
                const enemyDamageInfo = function (ignoreRange) {
                    const ck = '__dmg__|' + (ignoreRange ? 1 : 0);
                    const hit = effectCache.get(ck);
                    if (hit) return hit;
                    const info = { total: 0, best: 0, weak: 0 };
                    eachPlayer(env, target => {
                        if (target === player || attitude(env, player, target) >= 0) return;
                        try {
                            if (!ignoreRange && player.canUse && !player.canUse({ name: 'sha' }, target, false)) return;
                        } catch (e) { return; }
                        let effect = 0;
                        try { effect = G(env).damageEffect(target, player, player); } catch (e) { /* ignore */ }
                        if (effect > 0) {
                            info.total += effect;
                            info.best = Math.max(info.best, effect);
                            if (target.hp <= 1 || countCardsSafe(target, 'h') === 0) info.weak++;
                        }
                    });
                    effectCache.set(ck, info);
                    return info;
                };
                const daodanNewTargets = (lv) => {   // fanjiandaodan 升级射程新增可打目标
                    if (!hasSkill(player, 'fanjiandaodan')) return 0;
                    const curRange = playerRange;
                    const newRange = curRange + 2;
                    return countPlayers(env, cur =>
                        cur !== player && attitude(env, player, cur) < 0 &&
                        safeDist(env, player, cur) > curRange && safeDist(env, player, cur) <= newRange);
                };

                const shared = {
                    player, enemiesInRange, enemiesTotal, hasTargetInRange,
                    shaUsed, shaLimit, shaUseLeft: Math.max(0, shaLimit - shaUsed),
                    judgeThreat, trickThreat, teamHasDamage,
                    trickPressure, supportNeed, fangkong2NewProtected, zhuangjiafhPressure,
                    playerRange, enemyRanges, enemyEffectInfo, enemyDamageInfo, daodanNewTargets,
                    /** 生存风险分（血量部分不变；shan 缺牌项由 ctx 级补） */
                    baseRisk: 0,
                };
                const hp = player.hp || 0, maxHp = player.maxHp || hp;
                if (hp <= 1) shared.baseRisk += 0.6;
                else if (hp <= 2) shared.baseRisk += 0.3;
                else if (hp <= maxHp / 2) shared.baseRisk += 0.15;
                shared.baseRisk += Math.min(0.3, enemiesInRange * 0.1);

                if (cacheKey != null && typeof cacheKey === 'object') {
                    _sharedCacheRef.set(cacheKey, shared);
                }
                return shared;
            }

            /**
             * 构造「付款 payCards 之后」的局面上下文。
             * 付款只涉及手牌区(position 'h')，装备区不受影响。
             * @param {object|null} cacheKey  事件/帧 key，用于共享 buildShared；不跨事件缓存手牌结论。
             */
            function buildCtx(env, player, payCards, cacheKey) {
                const shared = buildShared(env, player, cacheKey);
                const hand = player.getCards ? player.getCards('h') : [];
                const pay = payCards || [];
                const paySet = new Set(pay);
                // 付款集匹配：优先引用相等。对引用不匹配的（测试 mock 重建对象场景），
                // 按 name+suit+number 做次数级剔除（同名片付几张就剔几张）。
                const keyOf = c => cardName(c) + '|' + (c.suit || '') + '|' + (c.number || '');
                const needKey = {};
                for (const c of pay) {
                    if (paySet.has(c) && hand.includes(c)) continue;   // 引用命中，下面 filter 已排除
                    const k = keyOf(c);
                    needKey[k] = (needKey[k] || 0) + 1;
                }
                const handAfter = hand.filter(c => {
                    if (paySet.has(c)) return false;
                    const k = keyOf(c);
                    if (needKey[k] > 0) { needKey[k]--; return false; }
                    return true;
                });
                const stats = handStats(env, player, handAfter);
                const beforeStats = paySet.size ? handStats(env, player, hand) : stats;
                const limit = handLimit(env, player);
                const hp = player.hp || 0;

                const ctx = {
                    env, player, paySet, handAfter, shared,
                    stats,           // 付款后手牌统计（增量）
                    beforeStats,     // 付款前手牌统计（增量）
                    limit,
                    overflowBefore: Math.max(0, beforeStats.total - limit),
                    overflowAfter: Math.max(0, stats.total - limit),
                    // —— 以下字段透传 shared，保持旧调用 ctx.enemiesInRange 等兼容 ——
                    enemiesInRange: shared.enemiesInRange, enemiesTotal: shared.enemiesTotal,
                    hasTargetInRange: shared.hasTargetInRange,
                    shaUsed: shared.shaUsed, shaLimit: shared.shaLimit, shaUseLeft: shared.shaUseLeft,
                    judgeThreat: shared.judgeThreat, trickThreat: shared.trickThreat,
                    teamHasDamage: shared.teamHasDamage,
                    // 风险分 = 全局血量风险 + 付款后缺闪惩罚
                    risk: shared.baseRisk + (stats.shan === 0 && hp <= 2 ? 0.2 : 0),
                };
                /** 付款后手牌中满足 pred 的张数 */
                ctx.countAfterH = function (pred) {
                    let n = 0;
                    for (const c of handAfter) { try { if (!pred || pred(c)) n++; } catch (e) {} }
                    return n;
                };
                /** 付款后 手牌+装备区 中满足 pred 的张数 */
                ctx.countAfterHE = function (pred) {
                    let n = ctx.countAfterH(pred);
                    eachCard(env, player, 'e', c => { try { if (!pred || pred(c)) n++; } catch (e) {} });
                    return n;
                };
                return ctx;
            }

            /* ================= 付款牌成本 ================= */

            /**
             * 单张付款牌的风险调整成本：牌面价值 + 生存/行动溢价。
             * 越大越不该付。返回负值表示“弃掉它本身有收益”（如判定区延时锦囊）。
             */
            function cardRiskCost(env, player, card, ctx) {
                ctx = ctx || buildCtx(env, player, []);
                const pos = safePos(env, card);
                if (pos === 'j') return -2;                    // 判定区牌被弃是收益（建造可用 hejs）
                let cost = safeValue(env, card);
                const st = ctx.beforeStats;
                const hp = player.hp || 0, maxHp = player.maxHp || hp;
                const inDanger = hp <= 2 || ctx.enemiesInRange > 0;
                const n = cardName(card);
                if (pos === 'e') cost += 1;                    // 已装备牌额外保留倾向
                if (n === 'shan') {
                    if (st.shan <= 1 && inDanger) cost += 9;   // 最后一张闪 + 有威胁：几乎不卖
                    else if (st.shan <= 1) cost += 3;
                    else if (hp <= 2) cost += 2;
                } else if (n === 'tao') {
                    if (st.tao <= 1 && (hp <= 2 || hp < maxHp)) cost += 7;
                    else if (st.tao <= 1) cost += 3;
                } else if (n === 'jiu') {
                    if (st.jiu <= 1 && hp <= 1) cost += 6;
                    else if (st.jiu <= 1 && hp <= 2) cost += 2;
                } else if (n === 'wuxie') {
                    if (ctx.judgeThreat || ctx.trickThreat) cost += 2.5;
                } else if (n === 'sha') {
                    // 本回合计划要打的杀不许轻易付掉
                    if (ctx.hasTargetInRange && st.sha <= ctx.shaUseLeft + 1) cost += 2.5;
                    else if (ctx.hasTargetInRange && st.sha <= 1) cost += 1;
                }
                if (st.total <= 2) cost += 1.5;                // 手牌见底时每张都贵
                return cost;
            }

            /* ================= 升级目录（成本/上限规则与 content 完全一致） ================= */

            /** 强化等级上限 = min(2, 建造等级+1)，与 content/filter 中 buildLevel 一致 */
            function upgradeCap(env, player) {
                return Math.min(2, countMark(player, '_jianzaochuan') + 1);
            }
            /** 一级2点、二级3点 */
            function upgradeCost(lv) { return lv + 2; }

            /**
             * 当前可购买升级项：未满级、建造上限内、费用可负担；十项全能禁 jinengup。
             */
            function upgradeOptions(env, player, points) {
                const cap = upgradeCap(env, player);
                const out = [];
                for (const mark of UPGRADE_MARKS) {
                    const lv = countMark(player, mark);
                    if (lv >= cap) continue;
                    if (mark === 'jinengup' && hasSkill(player, 'shixiangquanneng')) continue;
                    const cost = upgradeCost(lv);
                    if (cost <= points) out.push({ mark, lv, cost });
                }
                return out;
            }

            /* ================= 升级边际收益（付款后局面） ================= */

            /**
             * 单项升级在「付款后局面」下的边际收益（不扣费，费用由调用方按 EXP_PT 扣）。
             * @param opt {{mark:string, lv:number, cost:number}}
             */
            function evalUpgradeGain(env, player, opt, ctx) {
                ctx = ctx || buildCtx(env, player, []);
                const st = ctx.stats, hp = player.hp || 0;
                let g = 0;
                switch (opt.mark) {
                    case 'mopaiup': {
                        // 后勤升级 = 上限+1 → 每回合 phaseBegin 回满到 mopaiup+1，
                        // 升级当下不增加现有 _yuanhang_mopai 标记（不立刻多摸），
                        // 每次 lose 也只 draw(1)。真实价值 = 未来回合多 1 次低手牌补摸。
                        const left = countMark(player, '_yuanhang_mopai');   // 当前剩余补牌标记
                        const cap = opt.lv + 1;                              // 现有上限（mopaiup+1）
                        g = 1.0;                                             // 基础：未来每回合多 1 token 的保底价值
                        // 付款后手牌已低到触发线（<= limit/2，非 <）→ 后勤本回合/下回合真实可触发
                        if (st.total <= ctx.limit / 2) g += 1.4;
                        else if (st.total <= ctx.limit / 2 + 1) g += 0.5;
                        // token 未回满（left < cap）说明上限确实有约束作用，升级多存 1 有意义
                        if (left < cap) g += 0.5;
                        // token 已等于上限（left >= cap）— 未来回合上限+1 仍多 1 次补摸，不减分
                        // 付款后手牌爆满 → 后勤本回合用不上，未来价值打折
                        if (st.total > ctx.limit) g -= 1.0;
                        break;
                    }
                    case 'wuqiup': {    // 射程：升级后「刚好能打到」的敌人数（用 shared 快照，全场只算一次）
                        let newly = 0;
                        for (const r of ctx.shared.enemyRanges) {
                            if (r.d > ctx.shared.playerRange && r.d - 1 <= ctx.shared.playerRange) newly++;
                        }
                        g = newly * 1.2 + (newly > 0 ? 0.8 : 0);
                        if (st.sha <= 0) g *= 0.3;               // 付款后没杀，射程暂时白买
                        break;
                    }
                    case 'useshaup': {  // 出杀次数：付款后真实杀数 vs 剩余可用次数
                        const extraNow = Math.min(st.sha, ctx.shaUseLeft);
                        const extraAfter = Math.min(st.sha, ctx.shaUseLeft + 1);
                        g = (extraAfter - extraNow) * 2.4;
                        if (extraAfter === extraNow) g += st.sha > 0 ? 0.5 : 0.15; // 只存未来价值
                        if (hasSkill(player, 'kaimuhangkong') || hasSkill(player, 'zhongxunca') ||
                            hasSkill(player, 'fanjiandaodan') || hasSkill(player, 'kaimuleiji')) g += 0.6;
                        break;
                    }
                    case 'jidongup': {  // 防御距离：升级后「恰好打不到我」的敌人数（shared.enemyRanges 一次算好）
                        let out = 0;
                        for (const r of ctx.shared.enemyRanges) {
                            if (r.canHitMe && r.wouldMissAfterPlus1) out++;
                        }
                        g = out * 1.4;
                        if (out === 0 && ctx.enemiesInRange > 0) g += 0.3;
                        if (st.shan === 0) g += 0.9;             // 付款后没闪，距离就是命
                        if (hp <= 2) g += 0.8;
                        break;
                    }
                    case 'shoupaiup': { // 手牌上限：按付款后真实溢出评估
                        if (ctx.overflowAfter > 0) g = Math.min(2.2, ctx.overflowAfter * 1.1);
                        else if (st.total === ctx.limit) g = 0.8;
                        else if (st.total >= ctx.limit - 1) g = 0.4;
                        else g = 0.15;                            // 付款后离上限远，买了也用不上
                        break;
                    }
                    case 'jinengup': {
                        g = evalJinengupGain(env, player, opt, ctx);
                        break;
                    }
                }
                /* —— 风险/团队微调（沿用旧按钮 AI 的思路，保持行为风格一致） —— */
                if (ctx.risk > 0.5) {
                    if (opt.mark === 'jidongup' || opt.mark === 'shoupaiup') g += 1.5;
                    if (opt.mark === 'jinengup' && hasSkill(player, 'yaosai') && hp <= 2) g += 2.5;
                    if (opt.mark === 'wuqiup' || opt.mark === 'useshaup') g -= 1.2;
                } else {
                    // 质变一级：仅当 jinengup 命中舰种分支才算（无舰种时 evalJinengupGain 已返 0）
                    if (opt.mark === 'jinengup' && opt.lv === 0 && g > 0) g += 1.2;
                    if (opt.mark === 'wuqiup' || opt.mark === 'useshaup') g += 0.4;
                }
                if ((hasSkill(player, 'zhanliebb') || hasSkill(player, 'yaosai')) && !ctx.teamHasDamage &&
                    (opt.mark === 'wuqiup' || opt.mark === 'useshaup')) g += 1.2;
                return g;
            }

            /**
             * jinengup 分支收益：移植自旧 chooseButton ai，
             * 全部改为「付款后手牌」计数（ctx.countAfterH / countAfterHE）。
             */
            function evalJinengupGain(env, player, opt, ctx) {
                const currentLv = opt.lv, nextLv = opt.lv + 1;
                const st = ctx.stats;
                const handCards = st.total, shanCount = st.shan;
                const enemiesInRange = ctx.enemiesInRange, riskScore = ctx.risk;
                const hp = player.hp || 0, maxHp = player.maxHp || hp;
                // 无舰种技能时 jinengup 是纯白买：先探测是否命中任一升级分支，未命中直接 0
                const hitAnyBranch = hasSkill(player, 'kaimuhangkong') || hasSkill(player, 'fanjiandaodan') ||
                    hasSkill(player, 'kaimuleiji') || hasSkill(player, 'fangkongdaodan') || hasSkill(player, 'junfu') ||
                    hasSkill(player, 'fangkong2') || hasSkill(player, 'zhuangjiafh') || hasSkill(player, 'quzhudd') ||
                    hasSkill(player, 'yaosai');
                if (!hitAnyBranch) return 0;
                let baseScore = 1.0;   // 有舰种时的底分（质变一级在外层 lv0 微调体现）

                const addNewCardScore = function (newCards, weight) {
                    if (newCards > 0) baseScore += Math.min(3.5, newCards * weight);
                };
                // 敌我效果查询走 shared.enemyEffectInfo（按牌名+属性缓存，多按钮/多付款集复用）
                const getEnemyEffectInfo = ctx.shared.enemyEffectInfo;
                const addEffectScore = function (info, cap) {
                    if (info.total > 0) baseScore += Math.min(cap, info.best + info.total * 0.25 + info.weak * 0.5);
                };
                const countH = fn => ctx.countAfterH(fn);
                const countHE = fn => ctx.countAfterHE(fn);

                if (hasSkill(player, 'kaimuhangkong')) {           // 航母：比较付款后升级前后的同一攻击方案
                    const before = shiptypeskills.kaimuhangkong.planAirstrike(env, player, { cards: ctx.handAfter, level: currentLv });
                    const after = shiptypeskills.kaimuhangkong.planAirstrike(env, player, { cards: ctx.handAfter, level: nextLv });
                    // phaseUse 内强化时本回合的 phaseUseBegin 已过；这是未来机会，不是立即追加伤害。
                    // 保留通用的长期升级底分，只加新增净收益，避免重复计入原本已能攻击的目标。
                    baseScore += Math.min(3.5, Math.max(0, after.net - before.net) * 0.5);
                }

                if (hasSkill(player, 'fanjiandaodan')) {           // 导驱：导弹条件放宽 + 射程
                    const daodanCard = function (card, lv) {
                        if (lv <= 0) return safeSubtype(env, card) == 'equip1';
                        if (lv == 1) return safeType(env, card) == 'equip';
                        return safeType(env, card) != 'basic';
                    };
                    const beforeUpgrade = countHE(c => daodanCard(c, currentLv));
                    const afterUpgrade = countHE(c => daodanCard(c, nextLv));
                    addNewCardScore(afterUpgrade - beforeUpgrade, 1.5);
                    if (afterUpgrade > 0) {
                        // 导弹效果：lib.card 有 yuanchengdaodan9 时用之，否则回退 damageEffect（保持原语义）；
                        // 结果经 shared.enemyEffectInfo 缓存（按牌名 key）。
                        let missileInfo;
                        if (env.lib && env.lib.card && env.lib.card["yuanchengdaodan9"]) {
                            missileInfo = getEnemyEffectInfo({ name: "yuanchengdaodan9", isCard: true }, null, false);
                        } else {
                            missileInfo = ctx.shared.enemyDamageInfo(false);   // 回退 damageEffect（缓存路径）
                        }
                        addEffectScore(missileInfo, 3);
                        const newTargets = ctx.shared.daodanNewTargets(currentLv);
                        if (newTargets > 0) baseScore += Math.min(2.4, newTargets * 1.2);
                    }
                }

                if (hasSkill(player, 'kaimuleiji')) {              // 潜艇：雷杀花色放宽
                    const leijiCard = function (card, lv) {
                        const suit = safeSuit(env, card);
                        if (lv <= 0) return suit == 'heart' || suit == 'spade';
                        if (lv == 1) return suit == 'heart' || suit == 'spade' || suit == 'diamond';
                        return true;
                    };
                    const beforeUpgrade = countH(c => leijiCard(c, currentLv));
                    const afterUpgrade = countH(c => leijiCard(c, nextLv));
                    addNewCardScore(afterUpgrade - beforeUpgrade, 1.2);
                    let srcDmg = 0;
                    try { srcDmg = (player.getHistory ? player.getHistory("sourceDamage") : []).length; } catch (e) {}
                    if (afterUpgrade > 0 && srcDmg == 0) {
                        addEffectScore(getEnemyEffectInfo({ name: 'sha', nature: 'thunder', isCard: true }, 'thunder', true), 3);
                    }
                }

                if (hasSkill(player, 'fangkongdaodan')) {          // 防空导弹存储位
                    let storedMissiles = 0;
                    try { storedMissiles += player.getExpansions('daodan').length; } catch (e) {}
                    try { storedMissiles += player.getCards('s', c => c.hasGaintag && c.hasGaintag('daodan')).length; } catch (e) {}
                    const currentSlots = Math.max(0, 1 + currentLv - storedMissiles);
                    const nextSlots = Math.max(0, 1 + nextLv - storedMissiles);
                    const newSlots = Math.min(handCards, nextSlots) - Math.min(handCards, currentSlots);
                    if (newSlots > 0) {
                        baseScore += Math.min(3, newSlots * 1.2 + ctx.shared.trickPressure * 0.4);
                    }
                }

                if (hasSkill(player, 'junfu')) {                   // 军辅存牌位
                    let storedSupport = 0;
                    try { storedSupport += player.getExpansions('junfu').length; } catch (e) {}
                    try { storedSupport += player.getCards('s', c => c.hasGaintag && c.hasGaintag('junfu')).length; } catch (e) {}
                    const currentSupportSlots = Math.max(0, 1 + currentLv - storedSupport);
                    const nextSupportSlots = Math.max(0, 1 + nextLv - storedSupport);
                    const newSupportSlots = Math.min(handCards, nextSupportSlots) - Math.min(handCards, currentSupportSlots);
                    if (newSupportSlots > 0) {
                        baseScore += Math.min(3, newSupportSlots * 1.2 + ctx.shared.supportNeed * 0.4);
                    }
                }

                if (hasSkill(player, 'fangkong2')) {               // 防空圈保护范围（shared.fangkong2NewProtected 缓存）
                    const newProtected = ctx.shared.fangkong2NewProtected(currentLv);
                    if (newProtected > 0 && countCardsSafe(player, 'he') > 0) {
                        baseScore += Math.min(2.5, newProtected * 0.8 + riskScore);
                    }
                }

                if (hasSkill(player, 'zhuangjiafh')) {             // 装甲防护范围扩大（按等级缓存压力）
                    const armorPressure = ctx.shared.zhuangjiafhPressure(currentLv);
                    if (armorPressure > 0) baseScore += Math.min(2, armorPressure * 0.6 + riskScore);
                }

                if (hasSkill(player, 'quzhudd')) {                 // 驱逐回避率
                    const dodgePressure = enemiesInRange + (shanCount == 0 && hp <= 2 ? 1 : 0);
                    if (dodgePressure > 0) baseScore += Math.min(2, dodgePressure * 0.4 + riskScore);
                }

                if (hasSkill(player, 'yaosai')) {                  // 要塞回血上限
                    let yaosaiUsed = 0;
                    try { yaosaiUsed = (player.storage && player.storage.yaosai) || 0; } catch (e) {}
                    if (yaosaiUsed >= currentLv && yaosaiUsed < nextLv) {
                        let recoverScore = 2;
                        if (hp <= 1) recoverScore += 2;
                        else if (hp <= 2) recoverScore += 1;
                        if (hp < maxHp) recoverScore += 1;
                        baseScore += Math.min(4, recoverScore);
                    } else if (yaosaiUsed < nextLv && hp < maxHp) {
                        baseScore += 1.5;
                    }
                }

                if (hasSkill(player, 'yuanchengdaji') || hasSkill(player, 'bm_huanxing')) baseScore = 0;
                return Math.max(0, baseScore);
            }

            /* ================= 付款方案（三处 AI 的统一核心） ================= */

            /**
             * 求最优付款方案：
             *  枚举付款张数 k ∈ [max(0,2-exp), min(4,h)]，按付款成本升序贪心取 k 张，
             *  在 (经验+k) 点预算内按「净贡献 = 边际收益 - 费用×EXP_PT」贪心选升级组合，
             *  净收益 = Σ升级增益 + 剩余经验折现 - 付款成本（溢出位打折） - 行动底线罚。
             * @returns {?{net:number, k:number, pay:Card[], points:number, used:number,
             *             leftover:number, upgrades:Array, overflowBefore:number}}
             */
            function planPayment(env, player, cacheKey) {
                const hand = player.getCards ? player.getCards('h') : [];
                const exp = countMark(player, 'Expup');
                const minCards = Math.max(0, 2 - exp);
                const maxCards = Math.min(4, hand.length);
                if (minCards > maxCards) return null;

                // 本次发动帧 key：显式传入则用（chooseButton 链路），否则自建空对象。
                // WeakMap 按此 key 缓存 shared；不同 event/帧各自独立，绝不跨事件共享含手牌结论。
                const frameKey = (cacheKey && typeof cacheKey === 'object') ? cacheKey : {};
                const baseCtx = buildCtx(env, player, [], frameKey);
                const ranked = hand
                    .map(c => ({ card: c, cost: cardRiskCost(env, player, c, baseCtx) }))
                    .sort((a, b) => a.cost - b.cost);

                let best = null;
                for (let k = minCards; k <= maxCards; k++) {
                    const pay = ranked.slice(0, k).map(r => r.card);
                    let payCost = 0;
                    for (let i = 0; i < k; i++) {
                        // 前 overflowBefore 个付款位本来就要弃，成本打折
                        payCost += (i < baseCtx.overflowBefore) ? ranked[i].cost * OVERFLOW_DISCOUNT : ranked[i].cost;
                    }
                    const ctx = buildCtx(env, player, pay, frameKey);
                    const points = exp + k;
                    const scored = upgradeOptions(env, player, points)
                        .map(o => {
                            const gain = evalUpgradeGain(env, player, o, ctx);
                            return { o, gain, net: gain - o.cost * EXP_PT };
                        })
                        .filter(x => x.net > 0)
                        .sort((a, b) => b.net - a.net);
                    const chosen = [];
                    let budget = points, used = 0, upGain = 0;
                    for (const x of scored) {
                        if (x.o.cost <= budget) {
                            chosen.push({ mark: x.o.mark, cost: x.o.cost, gain: x.gain });
                            budget -= x.o.cost; used += x.o.cost; upGain += x.gain;
                        }
                    }
                    const leftover = points - used;
                    let net = upGain + leftover * STORE_PT_VALUE - payCost;
                    // 行动底线：付款后没有一张可出的牌而本来有 → 罚
                    if (k > 0 && ctx.stats.usable === 0 && baseCtx.stats.usable > 0) net -= 2.0;
                    if (!best || net > best.net) {
                        best = { net, k, pay, points, used, leftover, upgrades: chosen, overflowBefore: baseCtx.overflowBefore };
                    }
                }
                return best;
            }

            /* ================= 对外接口（供 globalskills.js 回调调用） ================= */

            /**
             * _qianghuazhuang 的 ai.result.player：发动意愿。
             * 有净增益为正的升级 → 发动；纯存经验仅当付款全部落在溢出额度内才发动；否则不强化。
             */
            function skillResult(env, player, cacheKey) {
                const plan = planPayment(env, player, cacheKey);
                if (!plan) return 0;
                if (plan.upgrades.length > 0 && plan.net > ACTIVATE_MIN) {
                    return Math.min(6, 0.8 + plan.net * 0.4);
                }
                if (plan.k > 0 && plan.k <= plan.overflowBefore && plan.net > ACTIVATE_MIN) {
                    return 0.6; // 将弃之牌转经验
                }
                return 0;
            }

            /**
             * _qianghuazhuang 的 check：与发动评价共用付款方案。
             * 方案内的牌给正分（按付款顺序递减），方案外的牌给负分避免误付；
             * 方案缓存在事件上，同一 chooseCard 过程只算一次。
             */
            function cardCheck(env, player, card, event) {
                let plan = event && event._qhPlan;
                if (!plan) {
                    plan = planPayment(env, player, event);   // 用 event 作 cacheKey，与 buttonScore 共享 shared
                    if (event && plan) { try { event._qhPlan = plan; } catch (e) {} }
                }
                if (!plan) return -1;
                const idx = plan.pay.indexOf(card);
                if (idx >= 0) return 10 - idx;
                return -cardRiskCost(env, player, card) - 0.5;
            }

            /**
             * 从 chooseButton 事件链上回溯技能事件，取出本次付款牌（event.cards）。
             * content 在 chooseButton 前已 addMark('Expup')，牌尚未弃置。
             */
            function resolvePayCards(event) {
                let e = event, guard = 0;
                while (e && guard++ < 24) {
                    try {
                        if (e.upgradeConfigMap && Array.isArray(e.cards)) return e.cards;
                        if (e.name === '_qianghuazhuang' && Array.isArray(e.cards)) return e.cards;
                    } catch (err) { /* ignore */ }
                    e = (e.getParent && e.getParent()) || e.parent || null;
                }
                return [];
            }

            /**
             * chooseButton 的 ai：按「付款后局面」评估每个升级项的净增收益
             * （边际收益 - 费用×EXP_PT）；store_only 兜底存经验。
             */
            function buttonScore(env, player, link, event) {
                if (link === 'store_only') return 0.01;
                if (UPGRADE_MARKS.indexOf(link) < 0) return 0;
                const lv = countMark(player, link);
                if (lv >= 2 || lv >= upgradeCap(env, player)) return 0;
                if (link === 'jinengup' && hasSkill(player, 'shixiangquanneng')) return 0;
                const cost = upgradeCost(lv);
                if (cost > countMark(player, 'Expup')) return 0; // Expup 已含本次付款点数
                // event 作 cacheKey：同一 chooseButton 的多个按钮共享 shared（敌我态度/射程/威胁等），
                // 付款集 resolvePayCards 只算一次，ctx 只算增量。
                const ctx = buildCtx(env, player, resolvePayCards(event), event);
                const gain = evalUpgradeGain(env, player, { mark: link, lv, cost }, ctx);
                return gain - cost * EXP_PT;
            }

            /* ================= 建造(_jianzaochuan) ================= */

            /** 建造 check：溢出时更愿意弃；判定区牌优先弃（收益）；其余按风险成本 */
            function jianzaoCardCheck(env, player, card) {
                const ctx = buildCtx(env, player, []);
                if (safePos(env, card) === 'j') return 15 - safeValue(env, card);
                const base = ctx.overflowBefore > 0 ? 9 : 6.5;
                return base - cardRiskCost(env, player, card, ctx);
            }

            /** 建造 ai.result.player：上限收益 - 最低成本三张不同花色付款 */
            function jianzaoResult(env, player) {
                try { if (player.hasMark && player.hasMark('_jianzaochuan')) return 0; } catch (e) {}
                if (countCardsSafe(player, 'hejs') < 3) return 0;
                // 与 filter 规则一致：没有进行过任何强化则不发动建造
                let totalLevels = 0;
                for (const m of UPGRADE_MARKS) totalLevels += countMark(player, m);
                if (totalLevels === 0) return 0;
                const ctx = buildCtx(env, player, []);
                const bySuit = {};
                eachCard(env, player, 'hejs', c => {
                    const s = safeSuit(env, c);
                    if (!s) return;
                    const cost = cardRiskCost(env, player, c, ctx);
                    if (bySuit[s] === undefined || cost < bySuit[s]) bySuit[s] = cost;
                });
                const costs = Object.keys(bySuit).map(k => bySuit[k]).sort((a, b) => a - b);
                if (costs.length < 3) return 0;
                const payCost = costs[0] + costs[1] + costs[2];
                let gain = 1.6;                                       // 血量上限 + 强化上限解锁
                if ((player.hp || 0) < (player.maxHp || 0)) gain += 0.8;
                let lv1 = 0;
                for (const m of UPGRADE_MARKS) if (countMark(player, m) === 1) lv1++;
                gain += Math.min(4, lv1 * 1.6);                        // 有1级项等升2级，解锁更值
                if (lv1 === 0) gain += 0.5;                            // 建造本身解锁（低优先级）
                if (ctx.overflowBefore > 0) gain += Math.min(1.2, ctx.overflowBefore * 0.5);
                const net = gain - payCost * 0.3;
                return net > 0 ? Math.min(6, net) : 0;
            }

            /* ================= 技能调用接口 ================= */

            /** 返回完整付款方案（含 Card 引用），供引擎内决策/测试采样 */
            function skillPlan(env, player) { return planPayment(env, player); }

            /**
             * 付款方案的 JSON 化快照（去 Card 引用），便于测试序列化。
             */
            function planSnapshot(env, player) {
                const p = planPayment(env, player);
                if (!p) return null;
                return {
                    net: p.net, k: p.k, points: p.points, used: p.used, leftover: p.leftover,
                    overflowBefore: p.overflowBefore,
                    pay: p.pay.map(c => ({ name: c.name, suit: safeSuit(env, c), value: safeValue(env, c) })),
                    upgrades: p.upgrades.map(u => ({ mark: u.mark, cost: u.cost, gain: +u.gain.toFixed(3) })),
                };
            }

            /**
             * 单项升级在指定付款集下的净收益（含付费折现）。
             * @param {Card[]|null} payCards 显式付款集；null 则沿用事件链回溯（真实 chooseButton 路径）
             */
            function paymentScore(env, player, mark, payCards, event) {
                if (mark === 'store_only') return 0.01;
                if (UPGRADE_MARKS.indexOf(mark) < 0) return 0;
                const lv = countMark(player, mark);
                if (lv >= 2 || lv >= upgradeCap(env, player)) return 0;
                if (mark === 'jinengup' && hasSkill(player, 'shixiangquanneng')) return 0;
                const cost = upgradeCost(lv);
                const ctx = buildCtx(env, player, payCards != null ? payCards : resolvePayCards(event));
                const gain = evalUpgradeGain(env, player, { mark, lv, cost }, ctx);
                return gain - cost * EXP_PT;
            }

            /** 建造(_jianzaochuan) 方案快照 */
            function jianzaoPlan(env, player) {
                return { score: jianzaoResult(env, player) };
            }

            return {
                skillPlan, planSnapshot, paymentScore, resolvePayCards, cardCheck,
                buttonScore, skillResult, _resetSharedCache, evalUpgradeGain, jianzaoPlan, jianzaoCardCheck,
            };
        })(),
    },
    /* _qianghuazhuang: { //2026.2.6,强化装备代码结构重置,原手工诗山代码转为注释保存
        name: "强化装备",
         prompt: "每回合限一次,你可以弃置二至四张牌,将手牌转化为强化点数,<br>每2点强化点数换一级永久的效果升级。二级需要3点。<br>（可选择如减少技能消耗、增加武器攻击距离、提高手牌上限等）<br>建造前强化上限一级,建造后强化上限2级。<br>已存储的经验会降低弃牌最低牌数", mark: true, intro: {
            marktext: "装备", content: function (storage, player) {//只有content与mark可以function吧,内容,介绍的文字与内容。
                var info = lib.skill._qianghuazhuang.getInfo(player);
                return '<div class="text center"><span class=greentext>用一摸一:' + info[0] + '<br>技能耗牌：' + info[1] + '</span><br><span class=firetext>出杀距离：-' + info[2] + '<br>攻击次数:' + info[3] + '</span><br><span class=thundertext>被杀距离：+' + info[4] + '<br>手牌上限:' + info[5] + '<br>Exp:' + info[7] + '</span></div>';
            },
        },
        mod: {
            attackFrom: function (from, to, distance) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return distance;
                var a = 0; if (from.countMark('wuqiup')) { var a = a + from.countMark('wuqiup') }; return distance - a;
            },
            attackTo: function (from, to, distance) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return distance;
                var a = 0; if (to.countMark('jidongup')) { var a = a + to.countMark('jidongup') }; return distance + a;
            },
            cardUsable: function (card, player, num) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return num;
                var a = 0; if (card.name == 'sha') return num + player.countMark('useshaup');
            },
            maxHandcard: function (player, num) {
                if (lib.config.extension_舰R牌将__qianghuazhuang === false) return num;
                var a = 0; if (player.countMark('shoupaiup')) { var a = a + player.countMark('shoupaiup') }; return num + a;
            },
        },
        enable: "phaseUse",
        usable: 1,
        init: function (player) {//初始化数组,也可以运行事件再加if后面的内容
            if (!player.storage._qianghuazhuang) player.storage._qianghuazhuang = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        },
        getInfo: function (player) {//让其他技能可以更简单的获取该技能的数组。
            if (!player.storage._qianghuazhuang) player.storage._qianghuazhuang = [0, 0, 0, 0, 0, 0, 0, 0, 0];
            return player.storage._qianghuazhuang;
        },
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__qianghuazhuang === false) return false;
            if (player.hasSkill("guzhuyizhi2")) { return 0; }//孤注一掷发动后禁用强化。
            var a = player.countMark('mopaiup'), b = player.countMark('jinengup'), c = player.countMark('wuqiup'), d = player.countMark('useshaup'), e = player.countMark('jidongup'), f = player.countMark('shoupaiup'), g = player.countMark('songpaiup'), h = player.countMark('Expup'), k = player.countMark('_jianzaochuan') + 1, lv = 0;
            lv = k * 6;//远航上限降低为2,总可用强化数量公式作相应修改
            if (player.countCards('h') > 0) { if ((a + b + c + d + e + f + g) >= (lv)) return false };
            return player.countCards('h') > 1 || player.countMark('Expup') > 1;
            //比较保守的设计,便于设计与更改。
            ;
        },
        filterCard: {}, position: "h", selectCard: function (card) {
            var player = get.player(), num = 0;
            num += (player.countMark('Expup'));
            //if(ui.selected.cards.length&&get.type(ui.selected.cards[0],'equip')=='equip'){num+=(1)};if(ui.selected.cards.length>1&&get.type(ui.selected.cards[1],'equip')=='equip'){num+=(1)};//装备不再记为2强化点数
            return [Math.max(2 - num, 0), Math.max(4 - num, 2)];
        },
        discard: false,
        lose: false,
        check: function (card) {//ui,参考仁德,ai执行判断,卡牌价值大于1就执行（只管卡片）当然,能把玩家设置进来就可以if玩家没桃 return-1。
            var player = get.player();
            //if (ui.selected.cards.length && get.type(ui.selected.cards[0], 'equip') == 'equip') return 5 - get.value(card);
            //if (ui.selected.cards.length >= Math.max(1, player.countCards('h') / 2)) return 0;
            //if (game.phaseNumber < 3) return 7 - get.value(card);
            if (player.countCards("h") > player.maxHandcard) return 9 - get.value(card);
            return 7 - get.value(card);
        },
        content: function () {//choiceList.unshift
            'step 0'
            var a = player.countMark('mopaiup'), b = player.countMark('jinengup'), c = player.countMark('wuqiup'), d = player.countMark('useshaup'), e = player.countMark('jidongup'), f = player.countMark('shoupaiup'), g = player.countMark('songpaiup'), h = player.countMark('Expup'), k = player.countMark('_jianzaochuan') + 1;
            player.storage._qianghuazhuang = [a, b, c, d, e, f, g, h, k];
            event.exp1 = cards.length;
            var choiceList = [];
            var list = [];
            //game.log(cards);
            event.cao = cards;
            //game.log(event.cao);
            var jieshao = ['后勤保障：上限+' + (a + 1) + '→' + (a + 2) + '远航（用一摸一）标记上限,<br>手牌少于手牌上限1/2时,失去手牌会摸一张牌。防守反击的保障<br>每轮上限1/2/3,在自己的回合重置使用次数。', '技能升级：+' + (b) + '→' + (b + 1) + ',重巡-降低必中攻击限制(杀/黑牌/任意牌)、轻巡-增加无效群体锦囊牌范围(1/2/3)、航母-降低万箭齐发限制(黑桃与梅花/黑桃与梅花与红桃/任意牌);<br>战列舰-增加防护范围(杀造成的伤害/杀和锦囊牌造成的伤害/所有伤害),导驱-增加射程(2/3/4)降低导弹条件（武器/装备/任意牌）、潜艇-降低雷杀条件(红桃/红桃或黑桃/红桃或黑桃或方块);<br>驱逐-增加回避概率(0.25/0.50/0.75)、军辅-增加存牌上限(1/2/3)、要塞-增加血量上限（0/1/2）。', '射程升级：+' + c + '→' + (c + 1) + '武器（出杀）攻击距离,<br>增加出杀攻击范围,虽然不增加锦囊牌距离,但胜在永久', '速射炮管：+' + d + '→' + (d + 1) + '出杀次数,<br>作为连弩的临时替代,进行多刀输出。', '改良推进器：+' + e + '→' + (e + 1) + '武器（被杀）防御距离<br>对手有更远的出杀范围才能对你出杀时,但不能防御锦囊牌。', '物流运输：+' + f + '→' + (f + 1) + '手牌上限,且蝶舞递装备给杀的距离提升,<br>双方状态差距越大,保牌效果越强。', '经验：+' + h + '→' + event.exp1 + ',将卡牌转为经验,供下次升级。（直接点确定也行）<br>1级技能需要两张牌才能强化,2级技能需要三张牌才能强化。<br>但无名杀不能读取这个界面的文本,导致四点经验即可强化两个不同等级技能']//player.getEquip(1),定义空数组,push填充它,事件变量可以自定义名字,什么都可以存。game.log('已强化:',a+b+c+d);
            var info = lib.skill._qianghuazhuang.getInfo(player);
            //game.log(info);
            if (info[0] < k && (info[0] + 2 <= info[6] + event.exp1) && info[0] <= 2) {
                list.push('mopaiup');
                choiceList.push(['mopaiup', jieshao[0]]);
            };
            if (info[1] < k && (info[1] + 2 <= info[6] + event.exp1) && info[1] <= 2 && !player.hasSkill("shixiangquanneng")) {
                list.push('jinengup');
                choiceList.push(['jinengup', jieshao[1]]);
            };
            if (info[2] < k && (info[2] + 2 <= info[6] + event.exp1) && info[2] <= 2) {
                list.push('wuqiup');
                choiceList.push(['wuqiup', jieshao[2]]);
            };//若此值：你强化的比目标多时,+1含锦囊牌防御距离。
            if (info[3] < k && (info[3] + 2 <= info[6] + event.exp1) && info[3] <= 2) {
                list.push('useshaup');
                choiceList.push(['useshaup', jieshao[3]]);
            };
            if (info[4] < k && (info[4] + 2 <= info[6] + event.exp1) && info[4] <= 2) {
                list.push('jidongup');
                choiceList.push(['jidongup', jieshao[4]]);
            };
            if (info[5] < k && (info[5] + 2 <= info[6] + event.exp1) && info[5] <= 2) {
                list.push('shoupaiup');
                choiceList.push(['shoupaiup', jieshao[5]]);
            };
            //      if(info[6]<k&&(info[0]+2<=info[7])&&info[6]<2){event.list.push('songpaiup');
            //  event.choiceList.push('+'+g+'→'+(g+1)+'给牌次数,<br>提升“先进雷达”技能的送牌范围。');};
            if (info[6] <= k && info[6] < 6) {
                list.push('Expup');
                choiceList.push(['Expup', jieshao[6]]);
            };
            //game.log(choiceList);
            event.first = true;    //存了6个变量,可以导出为button,与textbutton样式,看需求
            var xuanze = Math.max(Math.floor((event.cao.length + info[6]) / 2), 1);
            //game.log("xuanze" + xuanze);
            player.chooseButton([
                '将手牌转化为强化点数强化以下能力；取消将返还卡牌,未使用完的点数将保留。<br>强化上限默认为1,发动建造技能后提高。<br>一级强化需要2点,二级强化需要3点强化点数。<br>鼠标滚轮或下拉查看所有选项。',
                [choiceList, 'textbutton'],
            ]).set('filterButton', button => {
                var event = _status.event;
                if (ui.selected.buttons) {//for(var i=0;i<event.cao.length;i+=(1)){};测试失败的函数组合game.log(ui.selected.buttons,get.selectableButtons().includes(ui.selected.buttons),get.selectableButtons());游戏无名杀Button的限制,这个代码并没有起到实时计算的作用。
                    return true; //return xuanze >= player.countMark(ui.selected.buttons[0]) * 0.5 + 1;
                }
            }).set('ai', function (button) {
                var haode = [jieshao[0], jieshao[1]];
                var yingji = [];
                var tunpai = [jieshao[5]];//其实一个例子就行,不如直接if(){return 2;};
                if (game.hasPlayer(function (current) { return current.inRange(player) && get.attitude(player, current) < 0; }) < 1) { yingji.push(jieshao[2]) } else if (player.countCards('h', { name: 'sha' }) > 1) { yingji.push(jieshao[3]) };
                if (game.hasPlayer(function (current) { return player.inRange(current) && get.attitude(player, current) < 0; }) > 0) yingji.push(jieshao[4]);
                switch (ui.selected.buttons.length) {
                    case 0:
                        if (haode.includes(button.link)) return 3;
                        if (yingji.includes(button.link)) return 2;
                        if (tunpai.includes(button.link)) return 1;
                        return Math.random();
                    case 1:
                        if (haode.includes(button.link)) return 3;
                        if (yingji.includes(button.link)) return 2;
                        if (tunpai.includes(button.link)) return 1;
                        return Math.random();
                    case 2:
                        return Math.random();
                    default: return 0;
                }
            }).set('selectButton', [0, xuanze]);
            'step 1'
            //game.log(result.links, result.bool)//只能返还这两个,所以更适合技能,更需要循环的方式进行计算。
            if (!result.bool) {
                event.exp1 = 0;
                event.finish();
            };//取消强化
            if (result.bool) {  //player.addMark('Expup',event.cadechangdu);//先给经验再计算扣除经验升级,随着此项目的升级,花费也越多。通过一个有序的清单,遍历比对返回的内容,来定位要增加的标记/数组。
                player.addMark('Expup', event.exp1);
                event.exp1 = 0;
                for (var i = 0; i < result.links.length; i += (1)) {
                    if (!result.links.includes('Expup')) {
                        player.addMark(result.links[i], 1);
                        player.removeMark('Expup', 1 + player.countMark(result.links[i]));
                        //game.log('数组识别:', result.links[i], '编号', i, ',总编号', result.links.length - 1); 
                    }
                }
                player.discard(event.cao);
            };//从0开始,当介绍数组有内容==选项数组的内容（第i个）,就加的简称数组第i个(内容)标签。并通过game.log()调试,在出牌记录中查看执行效果。result.links.includes(event.list[i])&&
            'step 2'
            var a = player.countMark('mopaiup'), b = player.countMark('jinengup'), c = player.countMark('wuqiup'), d = player.countMark('useshaup'), e = player.countMark('jidongup'), f = player.countMark('shoupaiup'), g = player.countMark('songpaiup'), h = player.countMark('Expup'), k = player.countMark('_jianzaochuan') + 1;
            //game.log('结束', a, b, c, d, e, f, g, h, k);
            player.storage._qianghuazhuang = [a, b, c, d, e, f, g, h];
        },
        ai: {
            order: function (player) {
                var player = get.player();
                if (player.countMark('_jianzaochuan') < 3) { return 7 };
                return 1;
            },
            threaten: 0,
            result: {
                player: function (player) {
                    var player = get.player();
                    var num = player.countCards('h', { name: 'shan' }) - 1;
                    return num;
                },
            },
        },//装备上装备以后,ai剩下的装备可以考虑强化,应该会保留防具吧。
    }, */
    _wulidebuff: {
        mod: {
            maxHandcard: function (player, num) {//手牌上限
                if (lib.config.extension_舰R牌将__wulidebuff === false) return num;
                if (player.hasMark('_wulidebuff_jinshui')) {
                    num -= 1;
                    return num;
                };
                return num;

            },
            globalTo: function (from, to, distance) {
                if (lib.config.extension_舰R牌将__wulidebuff === false) return distance;
                if (to.hasMark('_wulidebuff_jiansu')) {
                    distance -= 1;
                    return distance
                };
                return distance;

            },
        },
        name: "属性效果", lastDo: true, forced: true, trigger: { source: "damageBefore", },
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__wulidebuff === false) return false;
            if ((event.nature && player != event.player) && event.num > 0 && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai')))
                return true
        },
        content: function () {
            var link = (game.hasPlayer(function (current) { return get.attitude(player, current) < 0 && current == trigger.player && current.isLinked(); }) - game.hasPlayer(function (current) { return get.attitude(player, current) > 0 && current == trigger.player && current.isLinked(); }));
            if (game.hasNature(trigger, 'thunder') && trigger.player.hujia > 0 && lib.config.extension_舰R牌将__hanbing_gai !== false) trigger.num++;
            if (trigger.nature == 'fire') {
                {
                    if (trigger.player.hasSkill('_wulidebuff_ranshao')) { trigger.player.addSkill('_wulidebuff_ranshao'); }
                    trigger.player.addMark('_wulidebuff_ranshao', 1);
                    game.log(get.translation(player.name) + '<span class=firetext>燃烧</span>' + get.translation(trigger.player.name) + '<span class=thundertext>,ta还能坚持到出完牌');
                };
                if (trigger.player.hp * 2 < trigger.player.maxHp) { player.$throwEmotion(trigger.player, 'yanhua') };
            };


            if (trigger.nature == 'ice' || (player.hasSkill('hanbing_skill') && trigger.nature == 'thunder')) {
                if (trigger.player.hasSkill('_wulidebuff_jiansu')) { trigger.player.addSkill('_wulidebuff_jiansu'); }
                trigger.player.addMark('_wulidebuff_jiansu');
                if (trigger.player.hujia > 0 && (trigger.nature === 'ice' || lib.config.extension_舰R牌将__hanbing_gai === false)) {
                    trigger.num += (1);
                    game.log('冰杀/寒冰剑雷杀对护甲加伤' + 1)
                };
                game.log(get.translation(player.name) + '<span class=thundertext>减速了:</span>' + get.translation(trigger.player.name) + '小心随之而来的集火');
                if (trigger.player.hp * 2 < trigger.player.maxHp) { player.$throwEmotion(trigger.player, 'wine') };
            };

            if (trigger.nature == 'thunder' && !player.hasSkill('hanbing_skill')) {
                if (trigger.player.hasSkill('_wulidebuff_jinshui')) { trigger.player.addSkill('_wulidebuff_jinshui'); }
                trigger.player.addMark('_wulidebuff_jinshui', 1);
                if ((trigger.player.hujia > 0)) {
                    var loseNum = trigger.num;
                    trigger.player.loseHp(loseNum);
                    game.log('雷杀穿透护甲:', loseNum);

                    // 将体力流失计入伤害来源的造成伤害统计
                    if (player) {
                        var sourceStat = player.getStat();
                        if (!sourceStat.damage) sourceStat.damage = 0;
                        sourceStat.damage += loseNum;
                    }

                    // 将体力流失计入承受者的受伤统计
                    var targetStat = trigger.player.getStat();
                    if (!targetStat.damaged) targetStat.damaged = 0;
                    targetStat.damaged += loseNum;

                    trigger.num -= (trigger.num);
                    //trigger.cancel;
                };
                game.log(get.translation(player.name) + '让:' + get.translation(trigger.player.name) + '进水减手牌上限了');
                if (trigger.player.hp * 2 < trigger.player.maxHp) { player.$throwEmotion(trigger.player, 'hehua') };
            };
            trigger.player.updateMarks();
        },
        subSkill: {
            jiansu: {
                name: "减速",
                intro: {
                    marktext: "减速",
                    content: function (storage, player) {
                        return ('减少1点与其他角色的防御距离,令舰船更容易被对手集火,雷杀的效果,不叠加计算');
                    },
                },
                priority: 3, forced: true, trigger: {
                    player: ["phaseJieshuBegin", "dying"],

                },
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__wulidebuff === false) return false;
                    return player.hasMark('_wulidebuff_jiansu');

                },
                content: function () {
                    player.removeMark('_wulidebuff_jiansu', player.countMark('_wulidebuff_jiansu'));
                    if (player.hasSkill('_wulidebuff_jiansu')) {
                        player.removeSkill('_wulidebuff_jiansu');

                    };
                }, sub: true,
            },
            jinshui: {

                name: "进水",
                intro: {
                    marktext: "进水",
                    content: function (storage, player) {
                        return ('减少1点手牌上限,在结束阶段会恢复,冰杀与袭击运输船的效果,不叠加计算也很可怕了');
                    },
                },
                priority: 2,
                forced: true,
                trigger: {
                    player: ["phaseJieshuBegin", "dying"],
                },
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__wulidebuff === false) return false;
                    return player.hasMark('_wulidebuff_jinshui');
                },
                content: function () {
                    player.removeMark('_wulidebuff_jinshui', player.countMark('_wulidebuff_jinshui'));
                    if (player.hasSkill('_wulidebuff_jinshui')) {
                        player.removeSkill('_wulidebuff_jinshui');
                    };
                },
                sub: true,
            },
            ranshao: {
                name: "燃烧",
                forced: true,
                priority: 1,
                trigger: { player: 'phaseAfter' },
                filter(event, player) {
                    return lib.config.extension_舰R牌将__wulidebuff !== false && player.hasMark('_wulidebuff_ranshao');
                },
                async content(event, trigger, player) {
                    player.setMark('_wulidebuff_ranshao', 0);
                    player.removeSkill('_wulidebuff_ranshao');
                    await player.damage(1, 'fire', 'nosource');
                    if (player.isIn()) await player.draw(2);
                },
                intro: {
                    marktext: "燃烧", content: function (storage, player) {//+player.countMark('_wulidebuff_ranshao')+'次,'+tishi
                        var player = get.player(); var tishi = '回合结束后受到一点火焰伤害,然后摸两张牌,火杀带来的负面效果,本回合被攻击了' + player.countMark('_wulidebuff_ranshao') + '次,'; if (player.countMark('_wulidebuff_ranshao') > 0 && player.hp <= 2) { tishi += ('可能小命不保,求求队友给点力,发挥抽卡游戏的玄学力量。”') }; if (player.countMark('_wulidebuff_ranshao') > 2 && player.hp <= 2) { tishi += ('“被集火了,希望队友能能继续扛起重任。') }; if (player.identity == 'nei') { tishi += ('为了自己的光辉岁月,我内奸一定能苟住,一定要苟住') }; if (player.identity == 'zhu') { tishi += ('我的生命在燃烧,') }; if (player.identity == 'zho') { tishi += ('同志,救我,我被火力压制了。') }; if (player.identity == 'fan') { tishi += ('就怕火攻一大片啊,我们的大好前程被火杀打到功亏一篑') };
                        return tishi;
                    },
                }, sub: true,
                ai: {
                    effect: {
                        player: function (card, player) {
                            var a = game.countPlayer(function (current) {
                                return current != player && (get.attitude(player, current) < 0 && (current.hasSkill('zhongxunca') || current.hasSkill('qingxun')));

                            });
                            if (card.name == 'tengjia') {
                                if (a > 0 || player.hasSkill('_wulidebuff_ranshao')) { return -10; };
                            }
                        },
                    },
                },
            },
        },
        intro: { content: function () { return "属性效果"; }, },
    },
    hanbing_skill: {//寒冰剑技能添加config控制,同名覆盖标包寒冰剑技能
        equipSkill: true,
        trigger: { source: "damageBegin2" },
        //direct:true,
        audio: true,
        filter: function (event) {
            if (lib.config.extension_舰R牌将__hanbing_gai === true) return false;
            return (
                event.card &&
                event.card.name == "sha" &&
                event.notLink() &&
                event.player.getCards("he").length > 0
            );
        },
        //priority:1,
        check: function (event, player) {
            var target = event.player;
            var eff = get.damageEffect(target, player, player, event.nature);
            if (get.attitude(player, target) > 0) {
                if (eff >= 0) return false;
                return true;
            }
            if (eff <= 0) return true;
            if (target.hp == 1) return false;
            if (
                event.num > 1 ||
                player.hasSkill("tianxianjiu") ||
                player.hasSkill("luoyi2") ||
                player.hasSkill("reluoyi2")
            )
                return false;
            if (target.countCards("he") < 2) return false;
            var num = 0;
            var cards = target.getCards("he");
            for (var i = 0; i < cards.length; i++) {
                if (get.value(cards[i]) > 6) num++;
            }
            if (num >= 2) return true;
            return false;
        },
        logTarget: "player",
        content: function () {
            "step 0";
            trigger.cancel();
            "step 1";
            if (trigger.player.countDiscardableCards(player, "he")) {
                player.line(trigger.player);
                player.discardPlayerCard("he", trigger.player, true);
            }
            "step 2";
            if (trigger.player.countDiscardableCards(player, "he")) {
                player.line(trigger.player);
                player.discardPlayerCard("he", trigger.player, true);
            }
        },
    },
    _hanbing_gai: {
        inherit: "hanbing_skill",
        trigger: { source: "damageBegin2", },
        equipSkill: false, ruleSkill: true, firstDo: true,
        filter: function (event, player) {//||player.hasSkill('hanbing_gai')
            if (lib.config.extension_舰R牌将__hanbing_gai === false) return false;
            return (event.nature == 'ice' || player.hasSkill('hanbing_skill') && event.card && event.card.name == 'sha') && event.notLink() && event.player.getCards('he').length > 0 && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
        },
        audio: "ext:舰R牌将/audio/skill:true",
        check: function (event, player) {
            var target = event.player;
            var eff = get.damageEffect(target, player, player, event.nature);
            if (get.attitude(player, target) > 0) {
                if (eff >= 0) return false;
                return true;
            }
            if (eff <= 0) return true;
            if (target.hp >= 2 && target.countCards('he') >= 2 && player.hasSkill('yunqingleng') && player.getHistory('useCard', function (evt) {
                return evt.card.name == 'jiu'
            }).length <= 0) return true;
            if (target.hp == 1) return false;
            if (player.getHistory('useCard', function (evt) {
                return evt.card.name == 'jiu'
            }).length >= 1) return false;
            if (event.num > 1 || player.hasSkill('tianxianjiu') ||
                player.hasSkill('luoyi2') || player.hasSkill('reluoyi2')) return false;
            if (target.countCards('he') < 2) return false;
            var num = 0;
            var cards = target.getCards('he');
            for (var i = 0; i < cards.length; i++) {
                if (get.value(cards[i]) >= 6) num++;
            }
            if (num >= 3 && player.getHistory('useCard', function (evt) {
                return evt.card.name == 'jiu'
            }).length <= 0) return true;
            if (num >= 2 && target.hasSkillTag("maixie") && player.getHistory('useCard', function (evt) {
                return evt.card.name == 'jiu'
            }).length <= 0) return true;
            if (num >= 2 && player.hasSkill('yunqingleng') && player.getHistory('useCard', function (evt) {
                return evt.card.name == 'jiu'
            }).length <= 0) return true;
            return false;
        },
        logTarget: "player",
        content: function () {
            "step 0"
            event.num1 = trigger.num * 2;
            //game.log(trigger.num, event.num1)
            trigger.cancel();
            "step 1"
            if (trigger.player.countDiscardableCards(player, 'he')) {
                player.line(trigger.player);
                player.discardPlayerCard('he', trigger.player, true); player.addMark('_hanbing_gai');
            } else {
                var a = Math.floor((event.num1 - player.countMark('_hanbing_gai')) / 2);
                //game.log(event.num1, Math.floor((event.num1 - player.countMark('_hanbing_gai')) / 2));
                player.removeMark('_hanbing_gai', player.countMark('_hanbing_gai')); trigger.player.damage(a); event.finish();
            };
            "step 2"
            if (player.countMark('_hanbing_gai') < event.num1 && player.countMark('_hanbing_gai')) { event.goto(1) } else {
                player.removeMark('_hanbing_gai', player.countMark('_hanbing_gai'));
            };
        },
        intro: { content: function () { return get.translation('__hanbing_gai' + '_info'); }, },
    },
    _tiaozhanbiaojiang: {
        superCharlotte: true, usable: 1, silent: true,
        trigger: { global: "gameStart", },
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__tiaozhanbiaojiang === false) return false;
            return true;
        },
        content: function () {
            if (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai') {
                if (!player.hasSkill('gzbuqu')) {
                    //game.log(player.identity)
                    player.addSkill('gzbuqu');
                    player.addSkill('tiaozhanzhuangbei');
                    player.useSkill('tiaozhanzhuangbei');
                    player.loseHp(player.hp - 1); player.draw(player.hp * 2 - 1);
                };
            };
        },
    },
    tiaozhanzhuangbei: {
        trigger: {
            global: "phaseBefore",
            player: "enterGame",
        },
        forced: true,
        firstDo: true,
        filter: function (event, player) {//"huijiahuihe",
            if (lib.config.extension_舰R牌将__tiaozhanbiaojiang === false) return false;
            return (event.name != 'phase' || game.phaseNumber == 0) && get.mode() == 'boss';
        },
        async content(event, trigger, player) {
            const weapons = [['qiantingss', 'yuleiqianting3'], ['quzhudd', 'quzhupao3'], ['qingxuncl', 'qingxunpao3'], ['zhongxunca', 'zhongxunpao3'], ['zhanliebb', 'zhanliepao3'], ['hangmucv', 'zhandouji3'], ['junfu', 'yuleiji3'], ['daoqu', 'jianzaidaodan3']];
            await player.equip(game.createCard2('xingyun', 'club', 1));
            const match = weapons.find(([skill]) => player.hasSkill(skill));
            if (match) await player.equip(game.createCard2(match[1], 'club', 1));
            await player.equip(game.createCard2('miki_binoculars', 'diamond', 1));
        },
        mod: {
            canBeDiscarded: function (card, player, target) {
                if (lib.config.extension_舰R牌将__tiaozhanbiaojiang === false) return;
                if (player !== target && get.position(card) === 'e' && get.mode() === 'boss' && ['equip1', 'equip5'].includes(get.subtype(card))) return false;
            },
        },
        intro: { content: function () { return get.translation(skill + '_info'); }, },
    },
    danzong: {
        trigger: {
            player: "useCard1",
        },
        filter: function (event, player, card) {
            var chusha = player.getAllHistory('useCard', function (evt) {
                return get.name(evt.card, 'sha') == 'sha';
            }).length, danzong = player.getAllHistory('useSkill', function (evt) { return evt.skill == "danzong"; }).length;
            var e = Math.random(), f = 0.4;
            if (player.hasSkill('quzhudd')) var f = 0.35;
            if (player.hasSkill('qingxuncl')) var f = 0.45;
            if (player.hasSkill('zhongxunca')) var f = 0.55;
            return event.card.name == 'sha' && !get.nature(event.card) && !player.hasSkill('danzong_damage') && (e < f || chusha > danzong * 4 + 4);
        },
        audio: "ext:1牌将修改:true",
        usable: 2,
        priority: 2,
        name: "附加属性杀",
        check: function (event, player) {//"useCard1",history.length%5==0;
            var eff = 0;
            for (var i = 0; i < event.targets.length; i++) {
                var target = event.targets[i];
                var eff1 = get.damageEffect(target, player, player);
                var eff2 = get.damageEffect(target, player, player, 'fire');
                if (player.hasSkill('quzhudd') || player.hasSkill('qiantingss')) var eff2 = get.damageEffect(target, player, player, 'thunder');
                if (player.hasSkill('zhanliebb') || player.hasSkill('hangmucv')) var eff2 = get.damageEffect(target, player, player, 'thunder');
                eff += eff2;
                eff -= eff1;
            }
            return eff >= 0;
        },
        prompt: function (event, player) {
            {
                if (player.hasSkill('quzhudd') || player.hasSkill('qiantingss')) { return '穿甲鱼雷' };
                if (player.hasSkill('zhanliebb') || player.hasSkill('hangmucv')) { return '弃牌穿甲弹' };
                return '点燃'
            };
        },
        "prompt2": function (event, player) {
            var evt = event;
            var chusha = player.getAllHistory('useCard', function (evt) {
                return get.name(evt.card, 'sha');
            }).length, danzong = player.getAllHistory('useSkill', function (evt) { return evt.skill == "danzong"; }).length;
            var tishi = '总计可用' + Math.floor(chusha / 4 - danzong) + '次,每回合限2次,令非属性' + get.translation(event.card) + '在计算伤害前：<br>', xiaochuan = player.hasSkill('quzhudd') || player.hasSkill('qiantingss'), dachuan = player.hasSkill('zhanliebb') || player.hasSkill('hangmucv');
            {
                if (xiaochuan) { tishi += ('获得雷属性（命中后：目标有护甲时,伤害穿透护甲；减少对手1点防御距离)。<br>被集火了,快跑') };
                if (dachuan) { tishi += ('获得雷属性（命中后：目标有护甲时,加1伤；减少对手1点手牌上限；放弃伤害,改为弃置对手的卡牌）<br>一般般啦,绝境求生。') };
                if (!dachuan && !xiaochuan) { tishi += ('获得火属性（命中后：目标回合结束后受到一点火焰伤害,并摸两张牌）。<br>团战利器') }
            }; tishi += (',每使用三张杀,使用次数+1'); return tishi
        },
        content: function () {//player.addTempSkill('qinggang_skill','useCard1');
            var chusha = player.getAllHistory('useCard', function (evt) {
                return get.name(evt.card, 'sha');
            }).length, danzong = player.getAllHistory('useSkill', function (evt) { return evt.skill == "danzong"; }).length;
            //return event.card.name=='sha'&&!event.card.nature&&chusha/2-danzong>0;   
            //game.log(chusha, danzong);

            /* trigger.card.nature = 'fire';
            if ((player.hasSkill('quzhudd') || player.hasSkill('qiantingss'))) { trigger.card.nature = 'thunder' }; if ((player.hasSkill('zhanliebb') || player.hasSkill('hangmucv'))) { trigger.card.nature = 'thunder'; };
            if (get.itemtype(trigger.card) == 'card') {
                var next = game.createEvent('zhuque_clear');
                next.card = trigger.card;
                event.next.remove(next);
                trigger.after.push(next);
                next.setContent(function () {
                    delete card.nature;
                });
            } */
            player.addSkill('danzong_damage');
        },
        subSkill: {
            damage: {
                equipSkill: true, frequent: true,
                trigger: { source: "damageBefore", },
                filter: function (event, player, card) {
                    return !event.nature;
                },
                prompt: "增强杀", "prompt2": "下一次造成伤害时,可以改变伤害属性（接近伤害的触发时机,几乎就是个特效）",
                content: function () {//player.addTempSkill('qinggang_skill','useCard1');
                    trigger.nature = 'fire';
                    if ((player.hasSkill('quzhudd') || player.hasSkill('qiantingss'))) { trigger.nature = 'thunder' }; if ((player.hasSkill('zhanliebb') || player.hasSkill('hangmucv'))) { trigger.nature = 'ice'; };
                    player.removeSkill('danzong_damage');
                },
                mark: true, intro: { marktext: "增强", content: function (storage, player) { return ('下一次造成伤害时,可以改变伤害属性（接近伤害的触发时机,几乎就是个特效）'); }, },
                sub: true,
            },
        },
        intro: {
            content: function () {
                return get.translation(skill + '_info');
            },
        },
    },
    _kaishimopai: {
        audio: "ext:1牌将修改:2",
        group: ["_kaishimopai_jieshu", "_kaishimopai_mark", "_kaishimopai_discover", "_kaishimopai_draw", "_kaishimopai_jieshudraw"],
        subSkill: {
            jieshu: {
                trigger: { player: "phaseJieshuBegin", },
                priority: 1, fixed: true, silent: true, frequent: true, forced: true, popup: false,
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__kaishimopai === false) return false;
                    return true;
                },
                content: function () {
                    'step 0'
                    if (player.countMark('_kaishimopai_jieshudraw')) { player.draw(player.countMark('_kaishimopai_jieshudraw')); player.removeMark('_kaishimopai_jieshudraw', player.countMark('_kaishimopai_jieshudraw')) };
                }, sub: true,
            },
            mark: {
                trigger: { player: "gainBegin", global: "phaseBeginStart", },
                priority: 1, silent: true, forced: true, popup: false,
                filter: function (event, player) {
                    return event.name != 'gain' || player == _status.currentPhase;
                },
                content: function () {
                    if (lib.config.extension_舰R牌将__kaishimopai === false) return false;
                    if (trigger.name == 'gain' && !player.isPhaseUsing()) trigger.gaintag.add('_kaishimopai'); else player.removeGaintag('_kaishimopai');
                },
                mark: false, intro: { marktext: "摸牌", content: function (storage, player) { return ('摸牌阶段获得的一些牌'); }, }, sub: true,
            },
            discover: {
                trigger: { player: "phaseDrawEnd", }, forced: true,
                filter: function (event, player) {//xinfu_bijing
                    if (lib.config.extension_舰R牌将__kaishimopai === false) return false;
                    return player.getCards('h', function (card) {
                        return card.hasGaintag('_kaishimopai') && card.hasGaintag('_kaishimopai');
                    }).length > 1;
                },
                content: function () {
                    'step 0'
                    event.cards = player.getCards('h', function (card) { return card.hasGaintag('_kaishimopai'); });
                    player.chooseToDiscard('he', false, event.cards.length).set('prompt2', '弃置等同于于摸牌阶段获得的牌数,然后随机获得一张你指定类别的卡牌。').set('ai', function (card) {
                        if (ui.selected.cards.length > 2) return -1;
                        if (card.name == 'tao') return -10;
                        if (card.name == 'jiu' && _status.event.player.hp == 1) return -10;
                        return 5 - get.value(card);
                    });
                    'step 1'
                    if (result.bool) {
                        player.chooseControl('<span class=yellowtext>基本', '<span class=yellowtext>装备', '<span class=yellowtext>锦囊', 'cancel2').set('prompt', get.prompt('_kaishimopai')).set('prompt2', '选择一张牌并发现之').set('ai', function (event, player) {
                            var player = get.player();

                            // 低血缺回复：基本牌优先
                            var needHeal = player.hp < player.maxHp && player.hp <= 2;
                            var hasTao = player.countCards('h', 'tao') > 0;
                            var hasJiu = player.countCards('h', 'jiu') > 0;
                            if (needHeal && !hasTao && !hasJiu) return 0; // 基本牌

                            // 有多刀/重巡/潜艇但缺杀：基本牌优先
                            var hasDuodao = player.hasSkill('duodao') || player.countMark('shachishu') > 0;
                            var isZhongxun = player.hasSkill('zhongxuncv');
                            var isQianting = player.hasSkill('qiantingss');
                            var lackSha = player.countCards('h', 'sha') < 1;
                            if ((hasDuodao || isZhongxun || isQianting) && lackSha) return 0; // 基本牌

                            // 打不到人或需要发动导驱：装备优先
                            var unreachableEnemies = game.countPlayer(function (current) {
                                return current != player && get.attitude(player, current) < 0 && !player.inRange(current);
                            });
                            var isDaoqu = player.hasSkill('daoququcv');
                            var lackWeapon = !player.getEquip(1);
                            if ((unreachableEnemies > 0 || isDaoqu) && lackWeapon) return 1; // 装备

                            // 需要解场/控场：锦囊优先
                            var enemyCount = game.countPlayer(function (current) {
                                return current != player && get.attitude(player, current) < 0;
                            });
                            var hasControlTrick = player.countCards('h', function (card) {
                                return get.type(card) == 'trick' && (card.name == 'wuxie' || card.name == 'wuzhong' || card.name == 'guohe' || card.name == 'shunshou');
                            }) > 0;
                            if (enemyCount >= 2 && !hasControlTrick) return 2; // 锦囊

                            // 默认：基本牌
                            return 0;
                        });
                    };
                    'step 2'
                    if (result.control != 'cancel2') {
                        //game.log(); 
                        var i = result.index; if (i == 0) { var a = ('basic') }; if (i == 1) { var a = ('equip') }; if (i == 2) { var a = ('trick') };
                        event.cards = [];
                        var cardPile = Array.from(ui.cardPile.childNodes);
                        var discardPile = Array.from(ui.discardPile.childNodes);
                        var cardList = cardPile.concat(discardPile);
                        event.cards.addArray(cardList.filter(function (card) {
                            return get.type(card, a) == a;
                            //game.log(get.type(card,a)==a);
                        }));
                        player.gain(event.cards[0], 'gain2');
                    }
                }, sub: true,
            },
            draw: {
                priority: 4, forced: true, popup: false, mark: false,
                trigger: { player: "phaseDrawBegin", },
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__kaishimopai === false) return false;
                    return true;
                },
                content: function () {
                    'step 0'
                    for (var i = 0; i < trigger.num; i += (1)) { if (trigger.num > 0 && player.countMark('_kaishimopai_draw')) { trigger.num -= (1); player.removeMark('_kaishimopai_draw', 1) } }
                }, sub: true, intro: { marktext: "减摸牌数", content: function (storage, player) { return ('减少摸牌阶段摸牌数'); }, },
            },
            jieshudraw: {
                trigger: { player: "phaseJudgeBefore", },
                name: "闭月", forced: true, usable: 1,
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__kaishimopai === false) return false;
                    return player.countCards('j') > 0
                },
                content: function () {
                    'step 0'
                    player.chooseControl('<span class=yellowtext>少摸一张牌' + '</span>', 'cancel2').set('prompt', get.prompt('判定藏牌')).set('prompt2', '准备阶段,若你的判定区有牌时,<br>你可以令自己的摸牌阶段少摸一张牌,<br>然后在自己的回合结束时摸一张牌。').set('ai', function (event, player) {
                        var player = get.player();

                        // 比较"下回合少摸一张"与"本回合结束摸一张"的时序价值

                        // 本回合结束摸牌的价值：
                        // 1. 延时锦囊压制严重（判定区牌数>=2）：结束时摸牌价值高，可以在下回合判定前补充手牌
                        var delayCardCount = player.countCards('j');
                        if (delayCardCount >= 2) return 0; // 发动

                        // 2. 当前手牌充足（>=手牌上限）：不急需立即摸牌，结束时摸更好
                        var handLimit = player.getHandcardLimit();
                        if (player.countCards('h') >= handLimit) return 0; // 发动

                        // 3. 本回合有大量出牌机会（出牌阶段能打出多张牌）：结束时摸牌可以避免超手牌上限弃牌
                        var canUseMultipleCards = player.countCards('h', function (card) {
                            return player.hasUseTarget(card);
                        }) >= 3;
                        if (canUseMultipleCards) return 0; // 发动

                        // 下回合摸牌阶段摸牌的价值：
                        // 1. 当前手牌不足（<3张）：急需补充手牌，摸牌阶段摸更好
                        if (player.countCards('h') < 3) return 1; // 不发动

                        // 2. 面临生存压力（低血且敌人多）：需要立即补充防御牌
                        var lowHp = player.hp <= 2;
                        var enemiesInRange = game.countPlayer(function (current) {
                            return current != player && get.attitude(player, current) < 0 && current.inRange(player);
                        });
                        if (lowHp && enemiesInRange >= 2) return 1; // 不发动

                        // 3. 判定区只有1张牌且不是乐不思蜀：摸牌阶段摸更稳定
                        if (delayCardCount == 1) {
                            var hasLebusishu = player.countCards('j', 'lebusishu') > 0;
                            if (!hasLebusishu) return 1; // 不发动
                        }

                        // 默认：不发动（摸牌阶段摸更稳定）
                        return 1;
                    });
                    'step 1'
                    if (result.control != 'cancel2') { player.addMark('_kaishimopai_jieshudraw'); player.addMark('_kaishimopai_draw'); };
                }, sub: true, mark: false, intro: { marktext: "闭月", content: function (storage, player) { return ('结束时摸一张牌'); }, },
            },
        },
        intro: { marktext: "摸牌", content: function (storage, player) { return ('获得一个技能时的标记'); }, },
    },
    zhongpaoduijue: {
        enable: "phaseUse", usable: 1, position: "hejs", complexCard: true,
        selectCard: function (card, player) { var player = get.player(); return [2, player.countMark('jinengup') + 2] },
        filterTarget: function (card, player, target) { if (target != player && player.inRange(target)) return true; },
        filter: function (event, player) {
            return !player.countCards('h', 'sha') || !player.canUse('sha', player);
        },
        filterCard: function (card, player) {
            if (ui.selected.cards.length) {
                return get.suit(card) == get.suit(ui.selected.cards[0]);
            }
            var cards = player.getCards('he');
            for (var i = 0; i < cards.length; i++) {
                if (card != cards[i]) {
                    if (get.suit(card) == get.suit(cards[i])) return true;
                }
            }
            return false;
        },
        check: function (card) {
            if (get.subtype(card) == 'equip2') { return false }; return 5 - get.value(card);
        },
        prompt: "当你无法使用杀时,你可以指定一个目标,弃置最多（2/3/4）张相同花色的牌,并与目标摸等量的牌,<br>然后你与目标轮流视为对对方使用一张决斗,<br>直到双方的决斗次数超过2n,n为你弃置的牌数。强化以减少对方摸的牌",
        async content(event, trigger, player) {
            const num = event.cards.length;
            const result = await player.chooseTarget('重炮对决：选择攻击范围内的一名其他角色', (card, player, target) => target !== player && target.isIn() && player.inRange(target)).set('ai', target => -get.attitude(player, target)).forResult();
            if (!result.bool) return;
            const target = result.targets[0];
            await player.draw(num);
            const draw = Math.max(0, num - player.countMark('jinengup'));
            if (draw) await target.draw(draw);
            for (let count = 0; count <= 2 * num; count++) {
                const source = count % 2 ? target : player;
                const victim = count % 2 ? player : target;
                if (!source.isIn() || !victim.isIn() || !source.canUse({ name: 'juedou' }, victim)) break;
                await source.useCard({ name: 'juedou', isCard: true }, victim, false);
            }
        },
        ai: {
            expose: 0,
            threaten: 0.8,
            order: 4,
            result: {
                target: function (target, player) {
                    if (get.attitude(player, target) < 0 && target.inRange(player)) {
                        if (player.countCards('he') > 3) { if (target.countCards('h') < 4) return -2; return -1 }; return 0
                    };
                },
            },
        },
        intro: {
            content: function () {
                return get.translation(skill);
            },
        },
    },
    _qyzhugeliang: {
        trigger: {
            global: "phaseBefore", player: "enterGame",

        }, forced: true,
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__qyzhugeliang === false) return false;
            return (event.name != 'phase' || game.phaseNumber == 0) && (get.mode() != 'boss' || (get.mode() == 'boss' && !lib.character[player.name][4].includes('boss') && player.identity == 'cai'));
        },
        content: function () {
            'step 0'
            if (player.identity == 'zhu') {
                event.choiceList = []; event.skills = []; event.cao = cards; event.jieshao = [];
                event.skills = ['qixing', 'nzry_cunmu', 'huogong', 'repojun', 'nlianji', 'new_reyiji']; for (var skill of event.skills) {
                    event.jieshao.push([skill, '<div class="popup text" style="width:calc(100% - 10px);display:inline-block"><div class="skill">【' + get.translation(skill) + '】</div><div>' + lib.translate[skill + '_info'] + '</div></div>'],);
                };
                event.choiceList = (event.jieshao);
                event.first = true;    //存了6个变量,可以导出为button,与textbutton样式,看需求
                var next = player.chooseButton(['令所有人获得一组技能或一张卡牌的使用权,用于熟悉游戏;这些技能（与附赠的技能）会在下一个回合开始后移除。', [event.choiceList, 'textbutton'],]);
                next.set('selectButton', [1]);//可以选择多个按钮,可计算可加变量。
                next.set('ai', function (button) {
                    switch (ui.selected.buttons.length) {
                        case 0: return Math.random(); default: return 0;
                    }
                });
            };
            'step 1'
            //game.log(result.links, result.bool);//只能返还这两个,所以更适合技能,更需要循环的方式进行计算。
            if (result.bool) {  //player.addMark('Expup',event.cadechangdu);//先给经验再计算         miki_binoculars smyyingshi  gwjingtian gushe tongxie jyzongshi reqiaoshui nlianji zhuandui reluoyi zhongji
                if (result.bool != 'cancel2') {
                    //game.log(); 
                    var targets = game.filterPlayer();
                    var f = result.index; for (var i = 0; i < targets.length; i++) {
                        if (result.links.includes('qixing')) { targets[i].addTempSkill('qixing', 'roundStart'); targets[i].addTempSkill('qixing2', 'roundStart') };
                        if (result.links.includes('reguanxing')) { targets[i].addTempSkill('reguanxing', 'roundStart'); targets[i].addTempSkill('nzry_cunmu', 'roundStart'); targets[i].addTempSkill('gwjingtian', 'phaseZhunbeiBegin'); if (i < targets.length / 2 - 1) { var s = targets.length - i; targets[s].useSkill('reguanxing'); }; };
                        if (result.links.includes('repojun')) { targets[i].addTempSkill('repojun', 'roundStart'); targets[i].addTempSkill('zhongji', 'roundStart'); targets[i].addTempSkill('tongxie', 'roundStart'); targets[i].addTempSkill('kaikang', 'roundStart') };
                        if (result.links.includes('nlianji')) { targets[i].addTempSkill('nlianji', 'roundStart'); targets[i].addTempSkill('songshu', 'roundStart'); targets[i].addTempSkill('weimu', 'roundStart'); };
                        if (result.links.includes('new_reyiji')) { targets[i].addTempSkill('jianxiong', 'roundStart'); targets[i].addTempSkill('ganglie', 'roundStart'); targets[i].addTempSkill('new_reyiji', 'roundStart'); };
                        if (result.links.includes('huogong')) { targets[i].chooseUseTarget({ name: 'huogong' }); };
                    };
                };
            }
        },
    },
    _yidong: {
        name: "移动座位", enable: "phaseUse", usable: 1,
        prompt: "与相邻的队友交换座次,适合互相攻击临近的目标。<br>事件过程为：双方交换座次,之后若你的座次靠后并处于出牌阶段,<br>翻面,目标获得额外回合。",
        filterTarget: function (card, player, target) {
            return get.attitude(player, target) > 0 && player != target && (target == player.next || target == player.previous);
        }, selectTarget: 1,
        filter: function (event, player) {
            if (lib.config.extension_舰R牌将__yidong === false) return false;
            return player.hasSkill('_yuanhang');
        },
        content: function () {
            game.log(game.countPlayer(function (current) { return current != player && (get.distance(current, player) == 1 && player.countCards('h', function (card) { return get.type(card, 'trick') == 'trick' }) || get.distance(current, player, 'attack') == 1 && lib.filter.cardUsable({ name: 'sha' }, player)) && get.attitude(player, current) < 0 }));
            game.swapSeat(player, target);
            if (target == player.previous) {
                var evt = _status.event.getParent('phaseUse');
                if (evt && evt.name == 'phaseUse') {//player.turnOver();
                    if (player.hasSkill('_yidong_yidong2')) { target.insertPhase(); player.addSkill('_yidong_yidong2'); }; event.finish();
                }
            };
            if (target == player.next) { target.turnOver(); event.finish() };
        },
        ai: {
            order: 1,
            result: {
                target: function (player, target) {
                    var ziji = game.countPlayer(function (current) { return current != player && (get.distance(current, player) == 1 || get.distance(current, player, 'attack') == 1) && get.attitude(player, current) < 0 }), mubiao = game.countPlayer(function (current) { return current != player && (get.distance(current, player) == 2 && get.distance(current, player, 'pure') == 2) && get.attitude(player, current) < 0 });
                    if (player.hasUnknown() || ziji > 0 || mubiao > 0) return 0;
                    var distance = Math.pow(get.distance(player, target, 'absolute'), 2);
                    if (!ui.selected.targets.length) return distance;
                    var distance2 = Math.pow(get.distance(player, ui.selected.targets[0], 'absolute'), 2); return Math.min(0, distance - distance2);
                },
            },
        },
        intro: { content: function () { return get.translation('_yidong2_info'); }, },
        subSkill: {
            yidong2: {
                name: "移动",
                trigger: { player: ["phaseJieshuBegin"], }, priority: 3, forced: true,
                filter: function (event, player) {
                    if (lib.config.extension_舰R牌将__yidong === false) return false;
                    return player.hasMark('_yidong_yidong2')
                },
                content: function () {
                    if (player.hasMark('_yidong_yidong2')) { player.removeSkill('_yidong_yidong2'); player.removeMark('_yidong_yidong2', player.countMark('_yidong_yidong2')); };
                }, intro: { content: function () { return ('移动过'); }, },
            },
        },
    },
};
export { globalskills };
