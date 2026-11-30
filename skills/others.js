import { lib, game, ui, get, ai, _status } from '../../../noname.js';

const others = {
    chire_zhangxun: {
        nobracket: true,
        trigger: { player: 'useCardAfter' },
        forced: true,
        marktext: '巡',
        intro: { content(storage) { return '已记录：' + (storage?.length ? storage.map(suit => get.translation(suit)).join('、') : '无'); } },
        onremove: true,
        filter(event, player) {
            const suit = get.suit(event.card);
            return ['spade', 'heart', 'club', 'diamond'].includes(suit) && !player.getStorage('chire_zhangxun').includes(suit);
        },
        async content(event, trigger, player) {
            player.markAuto('chire_zhangxun', [get.suit(trigger.card)]);
            const count = player.getStorage('chire_zhangxun').length;
            if (count === 2 && game.hasPlayer(target => target !== player && target.countGainableCards(player, 'he') > 0)) {
                const result = await player.chooseTarget('彰巡：获得一名其他角色的一张牌', true,
                    (card, player, target) => target !== player && target.countGainableCards(player, 'he') > 0)
                    .set('ai', target => get.effect(target, { name: 'shunshou_copy2' }, _status.event.player, _status.event.player)).forResult();
                if (result.bool) await player.gainPlayerCard(result.targets[0], 'he', true);
            } else if (count === 4) {
                if (game.hasPlayer(target => target !== player)) {
                    const result = await player.chooseTarget('彰巡：令一名其他角色失去1点体力', true,
                        (card, player, target) => target !== player)
                        .set('ai', target => get.effect(target, { name: 'losehp' }, _status.event.player, _status.event.player)).forResult();
                    if (result.bool) await result.targets[0].loseHp();
                }
                player.unmarkAuto('chire_zhangxun', player.getStorage('chire_zhangxun').slice());
            }
        },
    },
    weishan_xunpu: {
        nobracket: true,
        trigger: { player: 'phaseJieshuBegin' },
        direct: true,
        filter(event, player) { return player.countCards('h') < player.hp; },
        neighbors(player) {
            return [...new Set([player, player.getNext(), player.getPrevious()])].filter(target => target?.isIn());
        },
        async content(event, trigger, player) {
            const targets = lib.skill.weishan_xunpu.neighbors(player).sortBySeat(player);
            const result = await player.chooseControl('各摸一张牌', '各弃置一张牌', 'cancel2')
                .set('prompt', '巡浦：你和与你相邻的角色各摸一张牌或各弃置一张牌')
                .set('xunpuTargets', targets)
                .set('ai', () => {
                    const evt = _status.event, player = evt.player;
                    const draw = evt.xunpuTargets.reduce((sum, target) => sum + get.attitude(player, target), 0);
                    const discard = evt.xunpuTargets.reduce((sum, target) => sum - (target.countDiscardableCards(target, 'he') ? get.attitude(player, target) : 0), 0);
                    return Math.max(draw, discard) <= 0 ? 'cancel2' : draw >= discard ? '各摸一张牌' : '各弃置一张牌';
                }).forResult();
            if (result.control === 'cancel2') return;
            player.logSkill('weishan_xunpu', targets);
            for (const target of targets) {
                if (!target.isIn()) continue;
                if (result.control === '各摸一张牌') await target.draw();
                else if (target.countDiscardableCards(target, 'he')) await target.chooseToDiscard('巡浦：弃置一张牌', 'he', true);
            }
        },
    },
    weishan_huangshui: {
        nobracket: true,
        trigger: { player: 'loseAfter', global: 'loseAsyncAfter' },
        direct: true,
        availableCards(event, player) {
            return (event.getl(player)?.cards2 || []).filter(card => get.position(card, true) === 'd');
        },
        filter(event, player) {
            return event.type === 'discard' && event.getlx !== false &&
                lib.skill.weishan_huangshui.availableCards(event, player).length > 0 && game.hasPlayer(target => target !== player);
        },
        async content(event, trigger, player) {
            const result = await player.chooseTarget('黄水：令一名其他角色选择获得你本次弃置的一张牌',
                (card, player, target) => target !== player)
                .set('ai', target => get.attitude(_status.event.player, target)).forResult();
            if (!result.bool) return;
            const target = result.targets[0];
            const cards = lib.skill.weishan_huangshui.availableCards(trigger, player);
            if (!cards.length || !target.isIn()) return;
            player.logSkill('weishan_huangshui', target);
            const choice = await target.chooseButton(['黄水：选择获得一张牌', cards], true)
                .set('ai', button => get.value(button.link, _status.event.player)).forResult();
            if (choice.bool && target.isIn() && get.position(choice.links[0], true) === 'd') await target.gain(choice.links[0], 'gain2');
        },
    },
    tebiekongxi: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        intro: {
            content: function (storage, player, skill) {
                return '你的回合内,当你一次性失去两张或更多牌时,你可以摸一张牌；你的回合外,当你失去一张牌时,你可以将其置于武将牌上,称为“战”(至多三张),“战”可以当作无懈可击使用。';
            },
        },
        trigger: {
            player: "loseAfter",
            global: "loseAsyncAfter",
        },
        frequent: true,
        filter: function (event, player) {
            var evt = event.getl(player);
            if (!evt) return false;
            if (_status.currentPhase == player) {
                return evt.cards2.length >= 2;
            }
            if (evt.cards2.length < 1) return false;
            var zhandouji = player.getExpansions('zhandouji').length + player.getCards('s', function (card) { return card.hasGaintag('zhandouji') }).length;
            return zhandouji < 3;
        },
        check(event, player) {
            return true;
        },
        content: function () {
            'step 0'
            if (_status.currentPhase == player) {
                player.draw();
                event.finish();
                return;
            }
            var zhandouji = player.getExpansions('zhandouji').length + player.getCards('s', function (card) { return card.hasGaintag('zhandouji') }).length;
            if (zhandouji < 3) {
                player.chooseCardButton('将一张牌置于你的武将牌上,称为“战”,<br>至多为三<br>这些牌可以当作无懈可击使用', true, trigger.getl(player).cards2).set('ai', function (card) {
                    return true;
                });
            }
            else { event.finish(); }
            'step 1'
            if (result.bool) {
                player.addToExpansion(result.links, player, 'giveAuto').gaintag.add('zhandouji');
            }
        },
        /*  onremove: function (player, skill) {
             var cards = player.getExpansions(skill);
             if (cards.length) player.loseToDiscardpile(cards);
         },
         intro: {
             content: function () {
                 return get.translation(skill + '_info');
             },
         }, */

        group: "tebiekongxi_wuxie",
        subSkill: {
            wuxie: {
                enable: "chooseToUse",
                filter: function (event, player) {
                    return player.getExpansions('zhandouji').some(function (card) {
                        return game.checkMod(card, player, "unchanged", "cardEnabled2", player) !== false &&
                            event.filterCard(get.autoViewAs({ name: "wuxie" }, [card]), player, event);
                    });
                },
                hiddenCard: function (player, name) {
                    return name === "wuxie" && player.getExpansions('zhandouji').some(function (card) {
                        return game.checkMod(card, player, "unchanged", "cardEnabled2", player) !== false;
                    });
                },
                chooseButton: {
                    dialog: function (event, player) {
                        return ui.create.dialog("特别空袭：将一张战当无懈可击使用", player.getExpansions('zhandouji'), "hidden");
                    },
                    filter: function (button, player) {
                        var event = _status.event.getParent();
                        return player.getExpansions('zhandouji').includes(button.link) &&
                            game.checkMod(button.link, player, "unchanged", "cardEnabled2", player) !== false &&
                            event.filterCard(get.autoViewAs({ name: "wuxie" }, [button.link]), player, event);
                    },
                    check: function (button) { return 7 - get.value(button.link); },
                    backup: function (links) {
                        return {
                            selectCard: -1,
                            position: "x",
                            filterCard: function (card) { return card === lib.skill.tebiekongxi_wuxie_backup.card; },
                            viewAs: { name: "wuxie" },
                            card: links[0],
                        };
                    },
                    prompt: function () { return "将选中的战当无懈可击使用"; },
                },
                prompt: "将一张武将牌上的牌当无懈可击使用",
                sub: true,
                ai: {
                    basic: {
                        useful: [6, 4, 3],
                        value: [6, 4, 3],
                    },
                    result: {
                        player: 1,
                    },
                    expose: 0.2,
                },
            },
        },
        "_priority": 0,
    },
    zhanliexianfuchou: {
        nobracket: true,
        usable: 1,
        trigger: {
            source: "damageBegin1",
        },
        filter: function (event) {
            return event.num > 0;
        },
        forced: true,
        content: function () {
            /* var history = game.countPlayer2(target => target.getRoundHistory("damage", evt => {
                //game.log(evt.card);
                //game.log(evt.targets);
                //game.log(target);
                return get.tag(evt.card, 'damage') && target != player && evt.targets && evt.targets.includes(player);
            }).length); */
            var history = player.getRoundHistory("damage", evt => {
                //game.log(evt.card);
                //game.log(evt.targets);
                //game.log(target);
                return 1;
            }).length;
            //game.log(history);
            trigger.num += history;
        },
        ai: {
            threaten: 0.8,
        },
    },

    pangguanzhe: {
        nobracket: true,
        init(player, skill) {
            if (!player.storage.pangguanzhe) player.storage.pangguanzhe = [];
        },
        trigger: {
            player: "phaseBegin",
        },
        forced: true,
        filter(event, player) {
            //if (player.storage.pangguanzhe.length) return false;
            return true;
        },
        bannedList: ["pangguanzhe", "zhanliebb", "hangmucv", "kaimuhangkong", "zhongxunca", "qingxuncl", "daoxun", "hangxun", "leixun", "quzhudd", "qiantingss", "huokongld", "shixiangquanneng", "tiaozhanzhuangbei", "juejingfengsheng"],
        content: function () {
            "step 0"
            if (player.storage.pangguanzhe.length) {
                player.removeSkills(player.storage.pangguanzhe[0]);

            }
            player.storage.pangguanzhe = [];
            "step 1"
            var listm = [];
            var listv = [];
            event.skills = [];
            var func = function (skill) {
                var info = get.info(skill);
                if (!info || info.charlotte || info.hiddenSkill || info.zhuSkill || info.juexingji || info.limited || info.dutySkill || (info.unique && !info.gainable) || lib.skill.pangguanzhe.bannedList.includes(skill)) return false;
                return true;
            };
            event.players = game.filterPlayer();
            for (i in event.players) {
                //game.log(event.players[i]);
                if (event.players[i].name1 != undefined) listm = lib.character[event.players[i].name1][3];//主将
                else listm = lib.character[event.players[i].name][3];
                if (event.players[i].name2 != undefined) listv = lib.character[event.players[i].name2][3];//副将
                listm = listm.concat(listv);
                for (var j = 0; j < listm.length; j++) {
                    if (func(listm[j])) event.skills.push(listm[j]);
                }
            }
            //game.log(event.skills);
            "step 2"
            if (event.skills.length > 0) {
                event.result = event.skills.randomGet();
                /*player.chooseControl(event.skills)
                    .set('filterButton', button => {
                        if (ui.selected.buttons) {
                            return true;
                        }
                    }).set('ai', function (button) {
                        return event.skills.randomGet();
                    }).set('selectButton', 1);*///玩家选择一项
            } else event.finish();
            "step 3"
            //game.log(event.result);
            player.addTempSkills(event.result, { player: "dieAfter" });
            player.storage.pangguanzhe = [event.result];
            game.log(player, '获得了技能', '#g【' + get.translation(event.result) + '】');
            /*game.log(result.control);
            player.addTempSkills(result.control, { player: "dieAfter" });
            player.storage.pangguanzhe = [result.control];
            game.log(player, '获得了技能', '#g【' + get.translation(result.control) + '】');*/
        },
        group: ["pangguanzhe_judge"],
        subSkill: {
            judge: {
                trigger: {
                    global: "judge",
                },
                frequent: true,
                filter(event, player) {
                    var currentParent = event.getParent();
                    //game.log(currentParent.player);
                    //game.log(currentParent.name);
                    //game.log(player.storage.pangguanzhe);
                    if (currentParent.name == player.storage.pangguanzhe && currentParent.player == player) { return true; }
                    //if (event.fixedResult && event.fixedResult.suit) return true;
                    //return get.suit(event.player.judging[0], event.player);
                    return false;
                },
                content() {
                    "step 0";
                    var str = "请将其改为一种花色";
                    player
                        .chooseControl("spade", "heart", "diamond", "club")
                        .set("prompt", str)
                        .set("ai", function () {
                            var judging = _status.event.judging;
                            var trigger = _status.event.getTrigger();
                            var res1 = trigger.judge(judging);
                            var list = lib.suit.slice(0);
                            var attitude = get.attitude(player, trigger.player);
                            if (attitude == 0) return 0;
                            var getj = function (suit) {
                                return trigger.judge({
                                    name: get.name(judging),
                                    nature: get.nature(judging),
                                    suit: suit,
                                    number: get.number(judging),
                                });
                            };
                            list.sort(function (a, b) {
                                return (getj(b) - getj(a)) * get.sgn(attitude);
                            });
                            return list[0];
                        })
                        .set("judging", trigger.player.judging[0]);
                    "step 1";
                    if (result.control != "cancel2") {
                        player.addExpose(0.25);
                        player.popup(result.control);
                        game.log(player, "将判定结果改为了", "#y" + get.translation(result.control + 2));
                        if (!trigger.fixedResult) trigger.fixedResult = {};
                        trigger.fixedResult.suit = result.control;
                        trigger.fixedResult.color = get.color({ suit: result.control });
                    }
                },
                ai: {
                    rejudge: true,
                    tag: {
                        rejudge: 0.4,
                    },
                    expose: 0.1,
                },
                "_priority": 0,
            },
        },
        "_priority": 0,

    },
    hangkongyazhi: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        unique: true,
        enable: "phaseUse",
        skillAnimation: true,
        animationColor: "wood",
        mark: true,
        limited: true,
        filter: function (event, player) {
            if (player.storage.hangkongyazhi) return false;
            return player.hasSkill("kaimuhangkong");
        },
        filterTarget: function (card, player, target) {
            return true;
        },
        content: function () {
            player.awakenSkill('hangkongyazhi');
            player.removeSkill("kaimuhangkong");
            target.changeHujia(-target.hujia);

            target.addTempSkill("hangkongyazhi_fengyin", "roundStart");

        },
        // 发动意愿：对敌将（破甲+封技能收益为正）；对友方/己身无意义。
        // 代价是失去 kaimuhangkong，故仅当目标收益足够高才发动。
        ai: {
            order: 9,
            result: {
                // 入口：场上有值得压制的敌将才发动（高护甲或多技能敌将）。
                player(player) {
                    if (!player || player.storage.hangkongyazhi) return 0;
                    return game.hasPlayer(function (t) {
                        if (t == player || get.attitude(player, t) >= 0) return false;
                        // 敌将护甲>0 或持有可被封的非charlotte技能，才有压制价值
                        return t.hujia > 0 || t.getSkills(null, false, false).some(function (s) {
                            return !lib.skill[s]?.charlotte;
                        });
                    }) ? 1 : 0;
                },
                // 对候选敌将：破甲+封技能的收益（负值，乘敌对态度为正）。
                target(player, target) {
                    if (!target || get.attitude(player, target) >= 0) return 0;
                    var profit = 0;
                    // 破甲收益：目标护甲越多收益越高
                    profit += (target.hujia || 0) * 2;
                    // 封技能收益：目标非charlotte技能越多收益越高
                    profit += target.getSkills(null, false, false).filter(function (s) {
                        return !lib.skill[s]?.charlotte;
                    }).length;
                    // 高威胁目标加成
                    profit += Math.max(0, get.threaten(target));
                    return -(profit + 1); // 负值：对敌使用
                },
            },
        },
        intro: {
            content: "limited",
        },
        init: (player, skill) => (player.storage[skill] = false),
        "_priority": 0,
    },
    hangkongyazhi_fengyin: {
        init: function (player, skill) {
            player.addSkillBlocker(skill);
        },
        onremove: function (player, skill) {
            player.removeSkillBlocker(skill);
        },
        charlotte: true,
        skillBlocker: function (skill, player) {
            return !lib.skill[skill].charlotte;
        },
        mark: true,
        intro: {
            content: function (storage, player, skill) {
                var list = player.getSkills(null, false, false).filter(function (i) {
                    return lib.skill.hangkongyazhi_fengyin.skillBlocker(i, player);
                });
                if (list.length) return "失效技能：" + get.translation(list);
                return "无失效技能";
            },
        },
        "_priority": 0,
    },
    chuansuohongzha: {
        nobracket: true,
        group: ["chuansuohongzha_get", "chuansuohongzha_send"],
        ai: {
            threaten: 1.4,
        },
        subSkill: {
            get: {
                audio: "ext:舰R牌将/audio/skill:true",
                trigger: {
                    global: "useCardAfter",
                },
                round: 1,
                filter: function (event, player) {
                    if (event.cards.length && player != event.player && get.tag(event.card, 'damage') && !player.isDamaged()) {
                        for (var i = 0; i < event.cards.length; i++) {
                            if (get.position(event.cards[i], true) == "o") {
                                return true;
                            }
                        }
                        return false;
                    };
                    return false;
                },
                content() {
                    //game.log(trigger.cards);
                    player.gain(trigger.cards, "gain2");
                },
            },
            send: {
                audio: "ext:舰R牌将/audio/skill:true",
                trigger: {
                    player: "useCardAfter",
                },
                frequent: true,
                filter: function (event, player) {
                    return event.cards.length && get.tag(event.card, 'damage') && game.hasPlayer(function (current) {
                        return current.hp == current.maxHp;
                    });;
                },
                usable: 1,
                content() {
                    "step 0";
                    //game.log("chuansuohongzha1");
                    player
                        .chooseTarget(get.prompt("chuansuohongzha_send"), "将" + get.translation(trigger.cards) + "交给一名未受伤角色", function (card, player, target) {
                            return target.hp == target.maxHp;
                        })
                        .set("ai", function (target) {
                            if (target.hasJudge("lebu")) return 0;
                            let att = get.attitude(_status.event.player, target),
                                name = _status.event.cards[0].name;
                            if (att < 3) return 0;
                            if (target.hasSkillTag("nogain")) att /= 10;
                            if (name === "sha" && target.hasSha()) att /= 5;
                            if (name === "wuxie" && target.needsToDiscard(_status.event.cards)) att /= 5;
                            return att / (1 + get.distance(_status.event.player, target, "absolute"));
                        })
                        .set("cards", trigger.cards);
                    "step 1";
                    if (result.bool) {
                        //game.log("chuansuohongzha2");
                        //game.log(trigger.cards);
                        //game.log("chuansuohongzha3");
                        //game.log(result.targets);
                        result.targets[0].gain(trigger.cards, "gain2");
                    }
                },
            },
        },
    },
    fenzhandaodi: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        enable: ["chooseToRespond", "chooseToUse"],
        mod: {
            maxHandcardBase: function (player, num) {
                return player.maxHp;
            },
        },
        global: ["fenzhandaodi_block"],
        filterCard(card) {
            return get.color(card) == 'red';
        },
        position: "hes",
        viewAs: {
            name: "sha",
            nature: "thunder",
            storage: {
                fenzhandaodi: true,
            },
        },
        viewAsFilter(player) {
            if (!player.countCards('hes')) return false;
            return true;
        },
        prompt: "将一张红色牌当雷杀使用",
        check(card) { return 4 - get.value(card) },
        ai: {
            yingbian: function (card, player, targets, viewer) {
                return lib.card.sha.ai.yingbian(card, player, targets, viewer);
            },
            canLink: function (player, target, card) {
                return lib.card.sha.ai.canLink(player, target, card);
            },
            basic: {
                useful: [5, 3, 1],
                value: [5, 3, 1],
            },
            order: function (item, player) {
                return lib.card.sha.ai.order(item, player);
            },
            result: {
                target: function (player, target, card, isLink) {
                    return lib.card.sha.ai.result.target.apply(this, arguments);
                },
            },
            tag: {
                respond: 1,
                respondShan: 1,
                damage: function (card) {
                    if (game.hasNature(card, 'poison')) return;
                    return 1;
                },
                natureDamage: function (card) {
                    if (game.hasNature(card, 'linked')) return 1;
                },
                fireDamage: function (card, nature) {
                    if (game.hasNature(card, 'fire')) return 1;
                },
                thunderDamage: function (card, nature) {
                    if (game.hasNature(card, 'thunder')) return 1;
                },
                poisonDamage: function (card, nature) {
                    if (game.hasNature(card, 'poison')) return 1;
                },
            },
        },
        subSkill: {
            block: {
                mod: {
                    cardEnabled(card, player) {
                        let evt = get.event();

                        if (evt.name != "chooseToUse") {

                            evt = evt.getParent("chooseToUse");
                        }
                        if (!evt?.respondTo || !evt.respondTo[0].hasSkill("fenzhandaodi") || (evt.respondTo[1].name != "sha" && evt.respondTo[1].name != "sheji9")) {
                            return;
                        }
                        const suit = get.suit(card);
                        if (lib.suit.includes(suit) && suit === get.suit(evt.respondTo[1])) return false;
                    },

                },
                charlotte: true,
            },
        },
    },
    /* jinyangmaozhishi: {
                nobracket: true,
                audio: "ext:舰R牌将/audio/skill:true",
                trigger: { player: "dying", },
                forced: true,
                direct: true,
                filter: function (event, player) {
                    return event.name == "dying" && player.maxHp > 1;
                },
                content: function (event, player) {
                    player.loseMaxHp(1);
                    player.recover(1);
                },
                group: ["jinyangmaozhishi_mark"],
                subSkill: {
                    mark: {
                        trigger: { player: "loseMaxHpAfter", },
                        forced: true,
                        direct: true,
                        silent: true,
                        sub: true,
                        content: function (event, player) {
                            player.addMark("jinyangmaozhishi_mark", 1);
                        },
                        mark: true,
                        intro: {
                            marktext: "金",
                        },
                    },
                },
            }, */
    jinyangmaozhishi: {
        nobracket: true,
        unique: true,
        audio: "ext:舰R牌将/audio/skill:true",
        trigger: {
            target: "useCardToBefore",
        },
        mark: true,
        skillAnimation: true,
        limited: true,
        animationColor: "orange",
        init(player) {
            player.storage.jinyangmaozhishi = false;
        },
        check(event, player) {
            if (player.hp <= 1) {
                let evt = event.getParent(),
                    directHit = (evt.nowuxie && get.type(event.card, "trick") === "trick") || (evt.directHit && evt.directHit.includes(player)) || (evt.customArgs && evt.customArgs.default && evt.customArgs.default.directHit2);
                if (get.tag(event.card, "respondSha")) {
                    if (directHit || player.countCards("h", { name: "sha" }) === 0) return true;
                } else if (get.tag(event.card, "respondShan")) {
                    if (directHit || player.countCards("h", { name: "shan" }) === 0) return true;
                } else if (get.tag(event.card, "damage")) {
                    if (event.card.name === "huogong") return event.player.countCards("h") > 4 - player.hp - player.hujia;
                    if (event.card.name === "shuiyanqijunx") return player.countCards("e") === 0;
                    return true;
                }
            } else return false;
        },
        filter(event, player) {
            return event.player != player && player.isDamaged();
        },
        content() {
            player.awakenSkill("jinyangmaozhishi");
            player.storage.jinyangmaozhishi = true;
            //trigger.getParent().targets.remove(player);
            trigger.cancel();
        },
        ai: {
            order: 1,
            skillTagFilter(player, arg, target) {
                if (player != target || player.storage.jinyangmaozhishi) return false;
            },
            save: true,
            result: {
                player(player) {
                    return 10;
                },
            },
            threaten(player, target) {
                if (!target.storage.jinyangmaozhishi) return 0.8;
            },
        },
        intro: {
            content: "limited",
        },
        "_priority": 0,
    },
    /* zhengzhansihai: {
        nobracket: true,
        forced: true,
        mod: {
            maxHandcard: function (player, num) {
                return num += player.countMark("jinyangmaozhishi_mark");
            },
        },
        trigger: {
            source: "damageBegin4",
        },
        content: function () {
            trigger.num += player.countMark("jinyangmaozhishi_mark");
        },
        ai: {
            effect: {
                target: function (card, player, target) {
                    if (target.hasFriend() && target.maxHp > 1 && player.maxHp > 1) {
                        if ((get.tag(card, "damage") == 1 || get.tag(card, "loseHp")) && target.hp == target.maxHp) return [0, 1];
                    }
                },
            },
            threaten: function (player, target) {
                if (target.maxHp == 1) return 4;
                if (target.maxHp == 2) return 2;
                return 0.8;
            },
        },
    }, */
    zhengzhansihai: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        trigger: {
            player: "damageEnd",
            source: "damageSource",
        },
        usable: 1,
        filter: function (event, player) {
            if (event._notrigger.includes(event.player)) return false;
            return event.num > 0 && event.player && event.player.isIn();
        },
        content: function () {
            player.draw(player.maxHp - player.hp);
        },
        ai: {
            maixie: true,
        },
    },
    zhizhanzhige: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        trigger: {
            player: "phaseJieshuBegin",
        },
        check: function (event, player) {
            if ((player.getHistory("useCard", function (evt) {
                return evt.isPhaseUsing() && ["tao", "taoyuan", "kuaixiu9", "jingjixiuli9"].includes(get.name(evt.card));
            }).length > 0) && (player.hp == player.maxHp)) return false;
            return player.getHistory("useCard", function (evt) {
                return evt.isPhaseUsing() && ["basic", "trick"].includes(get.type(evt.card));
            }).length > 1;
        },
        filter: function (event, player) {
            return (
                player.getHistory("useCard", function (evt) {
                    return evt.isPhaseUsing() && ["basic", "trick"].includes(get.type(evt.card));
                }).length > 0
            );
        },
        async content(event, trigger, player) {
            const history = player.getHistory('useCard', evt => evt.isPhaseUsing() && ['basic', 'trick'].includes(get.type(evt.card))).slice();
            let used = 0;
            for (const record of history) {
                if (used >= 3 || !player.isIn()) break;
                const card = { name: record.card.name, nature: get.nature(record.card) };
                if (!player.hasUseTarget(card, true, true)) continue;
                const result = await player.chooseUseTarget(card).forResult();
                if (result.bool) used++;
            }
            if (player.isIn()) await player.turnOver();
        },
        /* trigger: {
            player: "phaseZhunbeiBegin",
        },
        check: function (event, player) {
            return 1;
        },
        content: function (event, player) {
            player.draw(2);
            player.turnOver();
            trigger.getParent("phase").phaseList.splice(trigger.getParent("phase").num + 1, 0, "phaseUse");
        }, */
    },
    jianjianleiji: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        usable: 1,
        enable: ["chooseToRespond", "chooseToUse"],
        mod: {
            cardUsable: function (card) {
                if (card.storage && card.storage.jianjianleiji) return Infinity;
            },
            targetInRange(card, player, target, now) {
                if (card.storage && card.storage.jianjianleiji) return true;
            },
        },
        filterCard(card) {
            return get.type(card) == 'equip';
        },
        position: "hes",
        viewAs: {
            name: "sha",
            nature: "thunder",
            storage: {
                jianjianleiji: true,
            },
        },
        viewAsFilter(player) {
            if (!player.countCards('hes')) return false;
        },
        prompt: "将一张装备牌当雷杀使用",
        check(card) { return 4 - get.value(card) },
        ai: {
            yingbian: function (card, player, targets, viewer) {
                return lib.card.sha.ai.yingbian(card, player, targets, viewer);
            },
            canLink: function (player, target, card) {
                return lib.card.sha.ai.canLink(player, target, card);
            },
            basic: {
                useful: [5, 3, 1],
                value: [5, 3, 1],
            },
            order: function (item, player) {
                return lib.card.sha.ai.order(item, player);
            },
            result: {
                target: function (player, target, card, isLink) {
                    return lib.card.sha.ai.result.target.apply(this, arguments);
                },
            },
            tag: {
                respond: 1,
                respondShan: 1,
                damage: function (card) {
                    if (game.hasNature(card, 'poison')) return;
                    return 1;
                },
                natureDamage: function (card) {
                    if (game.hasNature(card, 'linked')) return 1;
                },
                fireDamage: function (card, nature) {
                    if (game.hasNature(card, 'fire')) return 1;
                },
                thunderDamage: function (card, nature) {
                    if (game.hasNature(card, 'thunder')) return 1;
                },
                poisonDamage: function (card, nature) {
                    if (game.hasNature(card, 'poison')) return 1;
                },
            },
        },
    },
    jianduixunlian: {
        nobracket: true,
        audio: false,
        enable: "phaseUse",
        usable: 1,
        filter: function (event, player) {
            return game.hasPlayer(current => current.countCards("h") > 0);
        },
        filterTarget: function (card, player, target) {
            return target != player && (player.countCards("h") > 0 || target.countCards("h") > 0);
        },
        content: function () {
            "step 0"
            var list = [];
            var dialog = ["舰队训练：与" + get.translation(target) + "交换一种花色的所有手牌"];
            for (var suit of lib.suit.concat("none")) {
                if (target.countCards("h", { suit: suit })) {
                    dialog.push('<div class="text center">' + get.translation(suit + "2") + "牌</div>");
                    dialog.push(target.getCards("h", { suit: suit }));
                    list.push(suit);

                }
                if (player.countCards("h", { suit: suit }) && !target.countCards("h", { suit: suit })) {
                    list.push(suit);
                }
            }
            list.push('cancel2');
            player
                .chooseControl(list)
                .set("dialog", dialog)
                .set("ai", () => {
                    return _status.event.control;
                })
                .set(
                    "control",
                    (() => {
                        var getv = cards => cards.map(i => get.value(i)).reduce((p, c) => p + c, 0);
                        return list.sort((a, b) => {
                            return (getv(target.getCards("h", { suit: b })) - getv(player.getCards("h", { suit: b }))) - (getv(target.getCards("h", { suit: a })) - getv(player.getCards("h", { suit: a })));
                        })[0];
                    })()
                );
            "step 1"
            if (!result.control || result.control == "cancel2") {
                event.finish();
            } else {
                //game.log(get.translation(result.control));
                event.cards2 = target.getCards("h", { suit: result.control });
                event.cards1 = player.getCards("h", { suit: result.control });
                //game.log(get.translation(target) + "该花色的牌" + get.translation(event.cards2));
                //game.log(get.translation(player) + "该花色的牌" + get.translation(event.cards1));
                player.swapHandcards(target, event.cards1, event.cards2);
            }
        },
        ai: {
            order: 6,
            result: {
                player: 1,
                target: function (player, target) {
                    if (target.hasSkillTag("noh")) return 0;
                    return -0.2 * target.countCards("h");
                },
            },
        },
        "_priority": 0,
    },
    xiwangdeshuguang: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        trigger: {
            global: "phaseEnd",
        },
        filter: function (event, player) {
            var damagedPlayers = game.filterPlayer(current => current.getHistory('damage').length > 0 && current.isDamaged());
            return player.countCards("h") && damagedPlayers && damagedPlayers.length > 0;
        },
        frequent: true,
        content() {
            "step 0"
            player.chooseTarget(get.prompt('xiwangdeshuguang'), "选择一名本回合受过伤害的角色", function (card, player, target) {
                return target.getHistory('damage').length > 0 && target.isDamaged();
            }).set("ai", function (target) {
                var player = get.player();
                var att = get.attitude(player, target);
                return att;
            });
            "step 1"
            if (result.bool) {
                event.targets = result.targets[0];
                player.chooseToDiscard(get.prompt('xiwangdeshuguang'), "弃置一张手牌,令" + get.translation(event.target) + "恢复一点体力", 1).set("ai", function (card) {
                    return 9 - get.value(card);
                });
            }
            else { event.finish(); return; }
            "step 2"
            if (!result.bool) { event.finish(); return; }
            event.targets.recover();
        },
        ai: {
            threaten: 1.2,
        }
    },
    qiangxiu: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        enable: "phaseUse",
        usable: 1,
        selectTarget: 1,
        filterTarget: true,
        filter: function (event, player) {
            return true;
        },
        content: function () {
            "step 0"
            target.damage("nocard");
            "step 1"
            target.recover(1);
        },
        ai: {
            order: 2,
            damage: true,
            recover: true,
            result: {
                target: function (player, target) {
                    var att = get.attitude(player, target);
                    if (att >= 0 && target.hp >= 1) {
                        if (target.hasSkillTag("maixue")) return 2;
                        if (target.isDamaged()) return 0.5;
                    } else if (target.hp <= 1) {
                        return get.damageEffect(target, player) - 0.5;
                    } else {
                        return 0;
                    }
                },
            },
        },
    },
    liaowangtai: {
        nobracket: true,
        enable: "phaseUse",
        init: function (player) {
            if (!player.storage.liaowangtai) player.storage.liaowangtai = 0;
        },
        mod: {
            globalFrom: function (from, to, distance) {
                var totalLevels = 0;
                totalLevels += 2;//from.countMark('jinengup');
                if (from.hasSkill("liaowangtai")) {
                    totalLevels -= from.countMark("liaowangtai");
                }
                //game.log(from.countMark("liaowangtai"));
                return distance - totalLevels;
            },
        },
        filter: function (event, player) {
            return game.hasPlayer(function (current) {
                return current.countCards("h") && get.distance(player, current) == 1;
            });
        },
        selectTarget: 1,
        filterTarget: function (card, player, target) {
            return target.countCards("h") && get.distance(player, target) == 1;
        },
        content: function () {
            "step 0";
            player.draw(player.countMark("liaowangtai") + 1);
            player.addMark("liaowangtai", 1);
            player.useCard({ name: "huogong", isCard: true }, event.targets, "liaowangtai");
        },
        ai: {
            order: 3,
            expose: 0.2,
            threaten: 1.4,
            result: {
                target: function (player, target) {
                    return -1;
                },
            },
        },
        "_priority": 0,

    },
    huodezhuangbei: {
        nobracket: true,
        enable: "phaseUse",
        content: function () {
            var card = get.cardPile2(function (card) {
                return get.type(card, "trick") == "equip";
            });
            if (card) player.gain(card, "gain2", "log");
        },
    },
    huodeyanshi: {
        nobracket: true,
        enable: "phaseUse",
        content: function () {
            var card = get.cardPile2(function (card) {
                return get.type(card) == "delay";
            });
            if (card) player.gain(card, "gain2", "log");
        },
    },

    // ============================================
    // ① 塔林 - 弥坚
    // 触发时机：damageEnd（受到伤害后）
    // 效果：四选一 - 摸2张/杀不可响应/伤害+1/护甲+1
    // ============================================
    mijian: {
        audio: 2,//语音编号，2表示有两条语音交替播放
        trigger: { player: "damageEnd" },//受到伤害结算完毕后触发，player表示受害者是自己
        filter: function (event, player) {
            return true;//任何情况下都可以触发（无额外条件）
        },
        check: function (event, player) {
            return true;//AI判断：始终愿意发动（四个选项均有益）
        },
        frequent: true,
        content: function () {
            "step 0"
            var list = ['摸两张牌', '下一张杀无法被响应', '下一次造成伤害+1', '获得一点护甲'];

            if (player.storage.mijian) {
                var newList = list.filter(item => item != player.storage.mijian);
            } else {
                var newList = list;
            }
            //弹出四选一控制框，AI逻辑在ai回调中
            player.chooseControl(newList)
                .set('prompt', get.prompt('mijian'))//技能名作为标题
                .set('ai', function () {
                    var player = get.player();//get.player()获取当前做选择的角色
                    const options = _status.event.controls;
                    const preferred = player.hp <= 3 ? '获得一点护甲' : player.countCards('h') < 2 ? '摸两张牌' : '下一次造成伤害+1';
                    return options.includes(preferred) ? preferred : options[0];
                });
            "step 1"
            //result.index是chooseControl的选项索引（从0开始）
            switch (result.control) {
                case '摸两张牌':
                    player.draw(2);//摸两张牌
                    player.storage.mijian = '摸两张牌';
                    break;
                case '下一张杀无法被响应':
                    //添加临时技能标记，下次使用杀时触发
                    player.addSkill('mijian_nores');
                    player.storage.mijian = '下一张杀无法被响应';
                    break;
                case '下一次造成伤害+1':
                    //添加临时技能标记，下次造成伤害时触发
                    player.addSkill('mijian_jiashang');
                    player.storage.mijian = '下一次造成伤害+1';
                    break;
                case '获得一点护甲':
                    player.changeHujia(1);//护甲+1
                    player.storage.mijian = '获得一点护甲';
                    break;
            }
        },
        intro: {
            content: function () {
                return get.translation('mijian_info');
            },
        },
        ai: {
            maixue: true,
            threaten: 0.85,
        },
    },
    mijian_nores: {//弥坚子技能：下一张杀不可被响应（无法闪避）
        trigger: { player: "useCard" },//使用牌时触发
        forced: true,//锁定触发，不询问玩家
        direct: true,
        filter: function (event, player) {
            //只对杀和自制杀（sheji9）生效
            return event.card.name == "sha" || event.card.name == "sheji9";
        },
        content: function () {
            //directHit：令所有角色对此牌直接命中（不能使用闪响应）
            trigger.directHit.addArray(game.players);
            player.removeSkill('mijian_nores');//效果触发一次后移除，实现"下一次"限制
        },
        charlotte: true,//不在武将牌上显示此技能名
    },
    mijian_jiashang: {//弥坚子技能：下一次造成伤害+1
        trigger: { source: "damageBegin1" },//造成伤害开始时触发，source表示伤害来源是自己
        forced: true,
        direct: true,
        content: function () {
            trigger.num++;//伤害值+1
            player.removeSkill('mijian_jiashang');//触发一次后移除
        },
        charlotte: true,
    },

    // ============================================
    // ② 波特兰 - 善战
    // 触发方式：主动技（出牌阶段使用/响应阶段打出）
    // 效果：每轮限X+1次，弃一张基本牌，视为使用/打出任意基本牌
    //       X=本局累计造成的伤害点数（通过shanzhan_count子技能统计）
    // 实现思路：
    //   - shanzhan主技能：弹出目标牌类型选择框（chooseButton），再选手牌消耗
    //   - shanzhan_count：监听damageEnd事件，累计伤害到storage中
    //   - shanzhan_reset：监听phaseBegin（自己回合开始），清空本轮使用计数
    // ============================================
    shanzhan: {
        audio: 2,
        enable: ['chooseToUse', 'chooseToRespond'],//出牌阶段和响应阶段均可发动
        group: ['shanzhan_count', 'shanzhan_reset'],//关联的子技能组
        filter: function (event, player) {
            //检查本轮使用次数是否已达上限（上限=累计伤害数+1）
            var maxUse = (player.countMark('shanzhan_damage') || 0) + 1;
            if (player.countMark('shanzhan_used') >= maxUse) return false;
            //检查手牌中有没有基本牌可以消耗
            if (!player.countCards('hs', function (card) { return get.type(card) == 'basic'; })) return false;
            //检查当前情境下有没有至少一种基本牌可以使用/打出
            for (var name of ['sha', 'shan', 'tao', 'jiu']) {
                if (event.filterCard({ name: name, isCard: true }, player, event)) return true;
            }
            return false;
        },
        chooseButton: {
            dialog: function (event, player) {
                //构建可选的目标牌类型列表（只显示当前情境下能用的）
                var vcards = [];
                for (var name of ['sha', 'shan', 'tao', 'jiu']) {
                    var card = { name: name, isCard: true };
                    if (event.filterCard(card, player, event)) {
                        //vcard格式：['牌类型分类', '花色', '牌名']
                        vcards.push(['基本', '', name]);
                    }
                }
                return ui.create.dialog('善战', [vcards, 'vcard'], 'hidden');
            },
            backup: function (links, player) {
                //links[0]是玩家选中的按钮对应的vcard数组，links[0][2]是牌名
                return {
                    filterCard: function (card, player) {
                        return get.type(card) == 'basic';//消耗一张基本牌
                    },
                    selectCard: 1,//选择1张牌
                    viewAs: {
                        name: links[0][2],//视为玩家选择的牌类型
                        isCard: false,
                    },
                    check: function (card) {
                        return 5 - get.value(card);//AI：优先消耗价值低的牌
                    },
                    precontent: function () {
                        player.logSkill('shanzhan');//记录技能发动日志
                        player.addMark('shanzhan_used', 1, false);//本轮使用次数+1（false=不显示标记）
                    },
                };
            },
            prompt: function (links, player) {
                return '善战：将一张基本牌当作【' + get.translation(links[0][2]) + '】使用或打出';
            },
        },
        ai: {
            order: function (item, player) {
                if (_status.event.type == 'phase' && !player.countMark('jinzhi2') && player.getUseValue({ name: 'jiu' }, null, true) > 0 && player.countCards('h', 'sha')) return get.order({ name: 'jiu' }) + 1;
                return 1;
            },
            respondShan: true,
            respondSha: true,
            result: { player: 1 },//AI认为此技能对自己有益，会主动发动
        },
    },
    shanzhan_count: {//善战子技能：统计本局累计造成伤害
        trigger: { source: "damageEnd" },//造成伤害结算完毕后触发，source表示伤害来源是自己
        forced: true,
        charlotte: true,
        content: function () {
            //累计伤害存入storage（trigger.num是本次伤害点数）
            player.addMark('shanzhan_damage', trigger.num);
        },
    },
    shanzhan_reset: {//善战子技能：每轮开始时重置本轮使用次数
        trigger: { global: "roundStart" },
        forced: true,
        charlotte: true,
        content: function () {
            //清除本轮已使用次数的标记和造成伤害标记
            var used = player.countMark('shanzhan_used');
            if (used > 0) player.removeMark('shanzhan_used', used);
            var damaged = player.countMark('shanzhan_damage');
            if (damaged > 0) player.removeMark('shanzhan_damage', damaged);
        },
    },


    // ============================================
    // ④ 德意志A59 - 多能
    // 触发时机：phaseDrawBegin（摸牌阶段开始时）
    // 效果：放弃摸牌 → 观看牌堆顶4张 → 取类别各不同的牌 → 剩余放回顶部
    // 实现思路：
    //   step 0: skip('phaseDraw')跳过摸牌，get.cards(4)取4张展示
    //   step 1: chooseButton让玩家选取，filterButton限制同类型只选1张
    //   step 2: gain获得选中牌，cardsGotoPile将剩余放回牌堆顶
    // ============================================
    duoneng: {
        audio: 2,
        trigger: { player: "phaseDrawBegin" },//摸牌阶段开始时触发
        filter: function (event, player) {
            return !event.numFixed;//摸牌数未被固定（未被其他效果锁定）才能放弃摸牌
        },
        check: function (event, player) {
            return !event.num || event.num <= 2;//常规摸两张时，顶四张按类型取牌的期望收益更高
        },
        content: function () {
            "step 0"
            trigger.cancel();//放弃本次摸牌阶段
            //从牌堆顶取4张并展示给所有人（cardsGotoOrdering使牌进入公开区域）
            event.drawCards = get.cards(4);
            game.cardsGotoOrdering(event.drawCards);
            "step 1"
            //玩家从4张中选取类别各不相同的牌（每种类型最多选1张）
            var next = player.chooseButton(
                ['多能：选取类别各不同的牌（每类最多1张）', [event.drawCards, 'card']],
                [0, 3]//最少0张，最多3张（基本/锦囊/装备各1张）
            );
            next.set('filterButton', function (button) {
                //检查已选中按钮中是否有同类型的牌
                var selected = ui.selected.buttons;
                var cardType = get.type(button.link);
                for (var b of selected) {
                    if (get.type(b.link) == cardType) return false;//同类型已选，不允许再选
                }
                return true;
            });
            next.set('ai', function (button) {
                return get.value(button.link, get.player());//AI优先选价值高的牌
            });
            "step 2"
            //result.links是玩家选中的card对象数组
            var gained = (result.bool && result.links && result.links.length > 0) ? result.links : [];
            //过滤出未被选中的剩余牌
            var remaining = event.drawCards.filter(function (c) { return !gained.includes(c); });
            //玩家获得选中的牌（'draw'表示从牌堆获得的动画效果）
            if (gained.length > 0) player.gain(gained, 'draw');
            //剩余牌放回牌堆顶（按原顺序，最前面的在顶部）
            if (remaining.length > 0) {
                game.cardsGotoPile(
                    remaining.slice().reverse(),//reverse使原顺序第一张排在最顶部
                    ['top_cards', remaining],
                    function (evt, card) {
                        if (evt.top_cards.includes(card)) return ui.cardPile.firstChild;
                        return null;//放到牌堆顶部
                    }
                );
            }
        },
        intro: {
            content: function () { return get.translation('duoneng_info'); },
        },
    },

    // ============================================
    // ④ 德意志A59 - 代课
    // 触发时机：useCardAfter（使用基本牌/普通锦囊后）
    // 效果：选一名非目标角色 → 令其摸1张牌 → 再令其弃1张手牌
    // 设计意图：干扰敌人（摸牌可能帮助了敌人，但弃牌作为惩罚；对友军则纯收益）
    // ============================================
    daike: {
        audio: 2,
        trigger: { player: "useCardAfter" },//自己使用牌结算后触发
        filter: function (event, player) {
            var type = get.type(event.card);
            var type2 = get.type2(event.card);
            //只对基本牌和普通锦囊触发，不含延时锦囊
            if (type != 'basic' && (type != 'trick' || type2 == 'delay')) return false;
            //必须有非目标玩家（被目标的玩家已被直接影响，不重复操作）
            var targets = event.targets || [];
            return game.hasPlayer(function (current) {
                return !targets.includes(current);
            });
        },
        frequent: true,
        check: function (event, player) {
            var targets = event.targets || [];
            return game.hasPlayer(function (current) {
                return !targets.includes(current) && get.attitude(player, current) > 0;
            });
        },
        content: function () {
            "step 0"
            //选择一名非目标角色（非自己、非此次使用牌的目标）
            var triggerTargets = trigger.targets || [];
            player.chooseTarget(get.prompt('daike'), function (card, player, target) {
                var evt = _status.event.getTrigger();//获取触发的useCard事件
                var tgts = evt.targets || [];
                return !tgts.includes(target);
            }).set('ai', function (target) {
                var player = get.player();
                var attitude = get.attitude(player, target);
                if (attitude <= 0) return 0;
                return attitude + Math.max(0, target.getDamagedHp()) * 0.3;
            });
            "step 1"
            if (!result.bool) { event.finish(); return; }
            event.daikeTarget = result.targets[0];
            player.line(event.daikeTarget, 'green');//画一条绿色连线表示效果指向
            event.daikeTarget.draw(1);//目标摸1张牌
            "step 2"
            //目标弃置1张手牌
            if (event.daikeTarget.countCards('h') > 0) {
                event.daikeTarget.chooseToDiscard('h', true, '代课：弃置一张手牌')
                    .set('ai', function (card) {
                        return 6 - get.value(card);//AI弃价值低的牌
                    });
            }
        },
        intro: {
            content: function () { return get.translation('daike_info'); },
        },
    },

    // ============================================
    // ⑨ 齐柏林伯爵 - 枭啸
    // 锁定技：与齐柏林发生伤害关系的角色（打齐柏林或被打）获得"俯冲"标记
    // 触发时机：damageEnd（双向监听：player=被打到, source=打出伤害）
    // 判定：
    //   - 我是受害者（trigger.player == player）→ 攻击者（trigger.source）获得俯冲
    //   - 我是攻击者（trigger.source == player）→ 受害者（trigger.player）获得俯冲
    // 有yingfan_immune标记的角色免疫，不获得俯冲
    // ============================================
    xiaoxiao: {
        audio: 2,
        forced: true,//锁定技
        trigger: { player: "damageEnd", source: "damageEnd" },
        //双向监听：player=被打时触发；source=打人时触发
        filter: function (event, player) {
            //排除自伤（攻击自己）
            if (event.player == event.source) return false;
            //情况一：我是被打方，攻击者是别人
            if (event.player == player && event.source && event.source != player) return true;
            //情况二：我是攻击方，受害者是别人
            if (event.source == player && event.player && event.player != player) return true;
            return false;
        },
        content: function () {
            //确定获得俯冲标记的目标
            var markTarget;
            if (trigger.player == player) {
                markTarget = trigger.source;//有人打了我 → 攻击者获得俯冲
            } else {
                markTarget = trigger.player;//我打了别人 → 被打者获得俯冲
            }
            if (markTarget && !markTarget.hasSkill('yingfan_immune')) {
                markTarget.addMark('fuchong', 1);//俯冲标记+1（可见，供鹰返选择）
            }
        },
        intro: {
            content: function () { return get.translation('xiaoxiao_info'); },
        },
    },

    // ============================================
    // ⑨ 齐柏林伯爵 - 鹰返
    // 触发时机：phaseJieshuBegin（结束阶段）
    // 效果：选一名有俯冲标记的角色→该角色二选一：
    //   ① 将全部手牌交给齐柏林（失去手牌但无永久损失）
    //   ② 失去1点体力上限 + 永久免疫（不再获得俯冲，不再被鹰返选中）
    // 实现：
    //   - 选目标后移除其俯冲标记
    //   - target.chooseControl让目标自选
    //   - 方案②通过addSkill('yingfan_immune')实现永久免疫
    // ============================================
    yingfan: {
        audio: 2,
        trigger: { player: "phaseJieshuBegin" },//结束阶段开始时触发
        frequent: true,
        filter: function (event, player) {
            //需要场上有至少一名（非自己）持有俯冲标记的角色
            return game.hasPlayer(function (t) {
                return t != player && t.countMark('fuchong') > 0;
            });
        },
        check: function (event, player) {
            return true;//AI总是愿意发动（对敌人有害）
        },
        content: function () {
            "step 0"
            //选择一名有俯冲标记的角色作为目标
            player.chooseTarget(get.prompt('yingfan'), function (card, player, target) {
                return target != player && target.countMark('fuchong') > 0;
            }).set('ai', function (target) {
                //AI：优先选敌人（负态度=优先攻击对象）
                return -get.attitude(get.player(), target);
            });
            "step 1"
            if (!result.bool || !result.targets || !result.targets.length) {
                event.finish(); return;
            }
            var target = result.targets[0];
            event.yingfanTarget = target;
            //移除该目标的所有俯冲标记（已被鹰返"收割"）
            target.removeMark('fuchong', target.countMark('fuchong'));
            //让目标自主选择：交手牌 or 失去体力上限+免疫
            target.chooseControl('交出所有手牌', '失去1点体力上限并获得永久免疫')
                .set('prompt', get.translation(player) + '的鹰返：请选择一项')
                .set('ai', function () {
                    var t = get.player();//此AI视角是目标
                    //濒死或体力上限为1时，不能失去体力上限
                    if (t.hp <= 1 || t.maxHp <= 1) return 0;
                    //计算手牌总价值，若价值较高则宁可失去体力上限
                    var cardValue = t.getCards('h').reduce(function (sum, c) {
                        return sum + (get.value(c, t) || 0);
                    }, 0);
                    return cardValue > 9 ? 1 : 0;//手牌价值高则选免疫
                });
            "step 2"
            var target = event.yingfanTarget;
            if (result.index == 0) {
                //方案①：目标将所有手牌交给齐柏林
                var cards = target.getCards('h');
                if (cards.length > 0) {
                    player.gain(cards, target, 'give');//齐柏林获得目标所有手牌
                }
            } else {
                //方案②：目标失去1点体力上限 + 永久免疫
                target.loseMaxHp();//体力上限-1
                target.addSkill('yingfan_immune');//永久免疫技能
                game.log(target, '永久免疫了齐柏林伯爵的连环效果');
            }
        },
        intro: {
            content: function () { return get.translation('yingfan_info'); },
        },
    },
    yingfan_immune: {//鹰返免疫子技能：防止再次获得俯冲标记和被鹰返选中
        //此技能通过addSkill永久添加到目标角色，不会自动移除
        charlotte: false,//在武将牌上显示（让玩家知道自己免疫）
        intro: {
            content: function () { return '已免疫齐柏林伯爵的枭啸和鹰返效果。'; },
        },
    },

    // ============================================
    // ⑧ 阿拉斯加 - 先锋
    // ============================================
    xianfeng: {
        audio: 2,
        trigger: { player: "useCard" },//使用牌后触发（targets已确定）
        filter: function (event, player) {
            //需要有目标，且至少一个目标未横置
            return event.targets && event.targets.length > 0
                && event.targets.some(function (t) { return !t.isLinked(); });
        },
        frequent: true,
        getTargetValue: function (player, target, card) {
            var cancelledCardValue = -get.effect(target, card, player, player);
            var linkValue = get.effect(target, { name: "tiesuo", isCard: true }, player, player);
            return cancelledCardValue + linkValue;
        },
        content: function () {
            "step 0";
            //复制targets列表（防止在遍历中修改原数组导致跳过）
            var targetlist = trigger.targets.filter(current => !current.isLinked());
            player.chooseTarget(get.prompt("xianfeng"), get.prompt2("xianfeng"), function (card, player, target) {
                if (_status.event.targetlist.includes(target)) return true;
            }, [1, Infinity])
                .set("ai", function (target) {
                    var player = _status.event.player;
                    var card = _status.event.card;
                    return lib.skill.xianfeng.getTargetValue(player, target, card);
                })
                .set("card", trigger.card)
                .set("targetlist", targetlist);
            "step 1";
            if (!result.bool || !result.targets) { event.finish(); return; }
            for (var i = 0; i < result.targets.length; i++) {
                var t = result.targets[i];
                //从本次牌的目标列表移除：此次牌对其无效
                trigger.targets.remove(t);
                t.link();//横置目标武将牌（连环状态）
            }
        },
        intro: {
            content: function () { return get.translation('xianfeng_info'); },
        },
    },

    // ============================================
    // ⑧ 阿拉斯加 - 狂欢开幕
    // ============================================
    kuanhuankaimu: {
        audio: 2,
        nobracket: true,//防止4字以上技能名被截断
        zhuanhuanji: true,
        trigger: { global: "linkAfter" },
        mark: true,
        marktext: '☯',
        intro: {
            content(storage) {
                return '转换技。' + (storage ? '阳：你的回合内，场上有武将牌横置时，你可以摸一张牌。' : '阴：出牌阶段，你可以弃置一张牌，然后令一名角色重置其武将牌并摸一张牌。');
            },
        },
        filter(event, player) {
            if (!event.player.isLinked()) return false;
            if (player.storage.kuanhuankaimu && player.isPhaseUsing()) {
                const cause = event.getParent(parent => ['useCard', 'useSkill'].includes(parent.name), true);
                return cause?.player === player;
            }
            return false;
        },
        content: function () {
            player.draw(1);
            player.changeZhuanhuanji('kuanhuankaimu');
        },
        group: ['kuanhuankaimu_yin'],//阴面效果作为子技能
        intro: {
            content: function () { return get.translation('kuanhuankaimu_info'); },
        },
    },
    kuanhuankaimu_yin: {
        enable: "phaseUse",
        filter: function (event, player) {
            if (player.storage.kuanhuankaimu) return false;
            // 本出牌阶段内已取消过选牌（代价未付）则不再提供，避免 AI 反复选目标→取消的无成本循环。
            if (player.hasSkill('kuanhuankaimu_skip')) return false;
            return player.countCards('he', card => lib.filter.cardDiscardable(card, player)) > 0 && game.hasPlayer(function (t) { return t.isLinked(); });
        },
        check: function (event, player) {
            var lowestCardValue = Math.min.apply(null, player.getCards('he').map(function (card) {
                return get.value(card, player);
            }));
            return game.hasPlayer(function (target) {
                return target.isLinked() && get.attitude(player, target) > 0
                    && get.attitude(player, target) + 1 > lowestCardValue;
            });
        },
        // 评分（原缺失 → get.result 返回 {}，效果恒为 0，永不被选）：
        // 弃 1 手牌（代价）换“令横置角色重置并摸1张”。重置对友方有利（正值），对敌方不利（0，不主动帮敌方解除横置）。
        ai: {
            order: 2,
            result: {
                // 仅当场上存在横置友方时才有收益（否则只会帮敌方解除横置，或白白弃牌）
                player: function (player) {
                    return game.hasPlayer(function (t) {
                        return t.isLinked() && get.attitude(player, t) > 0;
                    }) ? 0.5 : 0;
                },
                // 技能层面评估时引擎不传入目标（已验证：10/10 次为 noTarget），目标选择由 chooseTarget 的 ai 按态度决定；
                // 有目标时：横置友方为 1，其他为 0。
                target: function (player, target) {
                    return target && target.isLinked() && get.attitude(player, target) > 0 ? 1 : 0;
                },
            },
        },
        content: function () {
            "step 0"
            // 先选目标、再付代价、最后结算并切换阴阳面：任何一步取消都不会留下“付了代价却没切换”的状态（否则会无限循环发动）。
            // 必选（true）：若可取消，AI 选了目标后又拒绝出牌会反复重选，形成无成本循环（已实测 202 次/局）
            player.chooseTarget('狂欢开幕：选择一名横置的角色，令其重置并摸1张牌', function (card, player, target) {
                return target.isLinked();//只能选横置的角色
            }, true).set('ai', function (target) {
                //AI：优先解除友方横置（态度>0则解除，<0则帮助敌人失去横置护盾）
                return get.attitude(get.player(), target);
            });
            "step 1"
            if (!result.bool || !result.targets || !result.targets.length) {
                event.finish(); return;
            }
            event.target = result.targets[0];
            //玩家选择弃置1张手牌（代价）
            // 弃牌可取消（false）：取消则直接结束，不弃牌、不切换阴阳面、不执行后续效果。
            player.chooseCard('he', get.prompt('kuanhuankaimu'), '弃置一张牌，令一名横置角色重置并摸1张牌', false, card => lib.filter.cardDiscardable(card, player))
                .set('ai', function (card) {
                    return 6 - get.value(card);//AI：优先弃价值低的牌
                });
            "step 2"
            if (!result.bool || !result.cards || !result.cards.length) {
                player.addTempSkill('kuanhuankaimu_skip', 'phaseUseAfter');//取消：本阶段不再提供，阶段结束后恢复
                event.finish(); return;//玩家取消
            }
            player.discard(result.cards);//弃置所选手牌
            player.logSkill('kuanhuankaimu');//记录技能发动日志（代价已付、目标已定，真正结算）
            player.changeZhuanhuanji('kuanhuankaimu');//切换阴阳面
            event.target.link();//重置：link()切换状态，从横置变为正常（因已横置，再link()则恢复）
            event.target.draw(1);//该角色摸1张牌

        },


    },

    // 狂欢开幕阴面取消标记：仅作为本出牌阶段的临时标记，无内容。
    kuanhuankaimu_skip: {},

    // ============================================
    // ⑦ 提尔比茨 - 牵制
    // 锁定技，三个复合效果：
    // 1. 手牌装备视为闪（无俾斯麦时激活，chooseToRespond）
    // 2. 回合外装备不可移动（暂简化：通过mod.targetEnabled2阻止顺手牵羊/过河拆桥）
    // 3. 有俾斯麦时，装备当任意基本牌（chooseToUse/Respond）
    // 实现思路：
    //   - group关联两个子技能分别处理效果1和效果3
    //   - 效果1(qianzhi_shan)在无俾斯麦时激活
    //   - 效果3(qianzhi_bismarck)在有俾斯麦时激活（并覆盖效果1）
    //   - mod.targetEnabled2实现效果2（回合外保护装备）
    // ============================================
    qianzhi: {
        audio: 2,
        forced: true,
        group: ['qianzhi_bismarck'],
        mod: {
            cardname(card, player, name) {
                if (lib.card[card.name].type == 'equip' && get.position(card) == 'h') return 'shan';
            },
            canBeDiscarded(card, source, player) {
                if (_status.currentPhase !== player && get.position(card) === 'e') return false;
            },
            canBeGained(card, source, player) {
                if (_status.currentPhase !== player && get.position(card) === 'e') return false;
            },
        },
        intro: {
            content: function () { return get.translation('qianzhi_info'); },
        },
    },
    qianzhi_bismarck: {
        charlotte: true,
        enable: ['chooseToUse', 'chooseToRespond'],//出牌和响应阶段均可
        filter: function (event, player) {
            if (!game.hasPlayer(function (p) { return p.isIn() && [p.name, p.name1, p.name2].some(name => ['bismarck_R', 'bisimai_R', 'gz_bismarck_R', 'gz_bisimai_R'].includes(name)); })) return false;
            if (!player.countCards('hs', function (card) { return lib.card[card.name].type == 'equip'; })) return false;
            //当前情境下至少有一种基本牌可用/可打出
            for (var name of ['sha', 'shan', 'tao', 'jiu']) {
                if (event.filterCard({ name: name, isCard: true }, player, event)) return true;
            }
            return false;
        },
        chooseButton: {
            dialog: function (event, player) {
                //展示当前情境可用的基本牌类型
                var vcards = [];
                for (var name of ['sha', 'shan', 'tao', 'jiu']) {
                    if (event.filterCard({ name: name, isCard: true }, player, event)) {
                        vcards.push(['基本', '', name]);
                    }
                }
                return ui.create.dialog('牵制', [vcards, 'vcard'], 'hidden');
            },
            backup: function (links, player) {
                return {
                    filterCard: function (card) { return lib.card[card.name].type == 'equip'; },
                    position: 'hs',
                    selectCard: 1,
                    viewAs: { name: links[0][2], isCard: true },//视为玩家选择的基本牌
                    check: function (card) { return 6 - get.value(card); },
                    precontent: function () { player.logSkill('qianzhi'); },
                };
            },
            prompt: function (links, player) {
                return '牵制（俾斯麦）：将一张装备当作【' + get.translation(links[0][2]) + '】使用或打出';
            },
        },
        ai: { result: { player: 1 } },
    },

    // ============================================
    // ⑦ 提尔比茨 - 北宅
    // 效果一：弃牌阶段，黑色手牌不计入手牌上限（通过addTempSkill+mod实现）
    // 效果二：弃牌阶段结束，可弃置2张黑色手牌，获得随机装备
    // 实现思路：
    //   - group: ['beizhai_limitadd', 'beizhai_gain'] 分别处理两个效果
    //   - beizhai_limitadd在phaseDiscardBegin触发，添加限制mod的临时技能
    //   - beizhai_limit（临时）修改maxHandcard，让黑色牌不计入上限
    //   - beizhai_gain在phaseDiscardEnd触发，提供弃2黑→随机装备的选项
    // ============================================
    beizhai: {
        audio: 2,
        mod: {
            ignoredHandcard: function (card, player) {
                if (get.color(card) == 'black') {
                    return true;
                }
            },
            cardDiscardable: function (card, player, name) {
                if (name == 'phaseDiscard' && get.color(card) == 'black') return false;
            }
        },
        trigger: { player: "phaseDiscardEnd" },//弃牌阶段结束时触发
        filter: function (event, player) {
            //需要手牌中有至少2张黑色牌才能发动
            return player.countCards('h', function (card) {
                return get.color(card) == 'black';
            }) >= 2;
        },
        frequent: true,
        check: function (event, player) {
            return true;//AI：总是愿意发动（装备牌是资源）
        },
        content: function () {
            "step 0"
            //玩家选择2张黑色手牌弃置
            player.chooseCard('h', '北宅：弃置两张黑色手牌以使用随机装备', [2, 2], function (card) {
                return get.color(card) == 'black';//只能选黑色牌
            }).set('ai', function (card) {
                return 6 - get.value(card);//AI：优先弃价值低的黑色牌
            });
            "step 1"
            if (!result.bool || !result.cards || result.cards.length < 2) {
                event.finish(); return;
            }
            player.discard(result.cards);//弃置选中的两张黑色牌
            //从牌堆随机取一张装备牌
            var equip = get.cardPile(function (card) {
                return get.type(card) == 'equip';
            });
            if (equip) {
                player.chooseUseTarget(equip);
            }
        },
        intro: {
            content: function () { return get.translation('beizhai_info'); },
        },
    },

    // ============================================
    // ⑥ 加贺 - 机动舰队
    // 锁定技，两个复合效果：
    // 1. mod.suit: ♦基本牌视为♣（方块基本牌在花色判定时当梅花处理）
    //    - 意义：♦杀 → ♣杀（黑色），可进一步触发黑色加成效果
    // 2. trigger: 黑色杀对有防具角色造成伤害时，伤害+1
    // 实现思路：
    //   - mod对象始终生效（不需要触发，是属性修改）
    //   - forced: true + trigger实现锁定触发（自动不询问）
    // ============================================
    jidongjiandui: {
        audio: 2,
        nobracket: true,//防止4字技能名截断显示
        forced: true,//锁定技：自动触发，不询问玩家
        mod: {
            suit: function (card, suit) {
                //将方块基本牌视为梅花（mod.suit参数：card=牌对象, suit=原始花色字符串）
                //返回新花色字符串则替换，不返回则保持原花色
                if (suit == 'diamond' && get.type(card) == 'basic') return 'club';
            }
        },
        trigger: { source: "damageBegin1" },//加贺作为伤害来源时（source=加贺）触发
        filter: function (event, player) {
            //条件一：造成伤害的牌是杀
            if (!event.card || event.card.name != 'sha') return false;
            //条件二：该杀是黑色的（♠或♣，含经mod转换后的♦杀→♣杀）
            if (get.color(event.card, player) != 'black') return false;
            //条件三：受伤目标有防具（getEquip(2)返回防具槽装备，null=没有）
            return event.player.getEquip(2) != null;
        },
        content: function () {
            trigger.num++;//伤害点数+1
        },
        intro: {
            content: function () { return get.translation('jidongjiandui_info'); },
        },
    },

    // ============================================
    // ⑥ 加贺 - 舰攻出击
    // 触发时机：source: damageEnd（加贺用杀造成伤害后）
    // 效果：
    //   1. 观看受伤目标手牌，选取1张（chooseButton展示目标手牌）
    //   2. 若取到非黑色牌，该目标视为对加贺使用一张无距限杀（可能反伤）
    // 设计意图：
    //   - 高风险高回报：强行取牌，但若取到红色牌则被反打
    //   - 黑色牌（含由机动舰队转换来的♣）安全，红色牌（♥♦）有风险
    // ============================================
    jiangongchuji: {
        audio: 2,
        nobracket: true,
        trigger: { source: "damageEnd" },//加贺造成伤害结算完毕后触发
        filter: function (event, player) {
            //只对杀造成的伤害触发，且目标需要在场且有手牌
            return event.card && event.card.name == 'sha'
                && event.player.isIn()
                && event.player.countCards('h') > 0;
        },
        check: function (event, player) {
            //AI判断：对敌人（态度<0）且其有手牌时发动
            return get.attitude(player, event.player) < 0;
        },
        content: function () {
            "step 0"
            var target = trigger.player;//受伤目标（被加贺打到的人）
            event.jiagaTarget = target;
            //展示目标的手牌供加贺选择（仅加贺可见，其他人不知道内容）
            player.chooseButton(
                ['舰攻出击：观看并选取一张' + get.translation(target) + '的手牌',
                [target.getCards('h'), 'card']],
                true//true=必须选择（不可取消）
            ).set('ai', function (button) {
                var p = get.player();
                var v = get.value(button.link, p);
                //黑色牌不会触发反击，更安全，稍微加权
                if (get.color(button.link) == 'black') v += 1;
                return v;
            });
            "step 1"
            if (!result.bool || !result.links || !result.links.length) {
                event.finish(); return;
            }
            event.jiagaCard = result.links[0];//选中的牌
            //加贺获得目标手中的该牌（'give'表示从他人手中夺取的动画效果）
            player.gain(event.jiagaCard, event.jiagaTarget, 'give');
            "step 2"
            //判断取到的牌是否为黑色（♠♣）
            if (get.color(event.jiagaCard) != 'black') {
                //非黑色：目标视为对加贺使用一张无距离限制的杀
                var t = event.jiagaTarget;
                if (t.isIn() && player.isIn()) {
                    //useCard: target(t)使用虚拟杀对player(加贺)
                    //第三参数false: 非连锁（不因技能触发而连锁使用）
                    var next = t.useCard({ name: 'sha', isCard: true }, player, false);
                    next.set('addCount', false);//不计入t的出牌次数
                    next.set('nodistance', true);//绕过距离限制
                }
            }
        },
        intro: {
            content: function () { return get.translation('jiangongchuji_info'); },
        },
    },

    // ============================================
    // SP大淀 - 末代旗舰
    // 触发时机：player useCard（使用锦囊牌时）
    // 效果：
    //   - 若有"讯"：获得其中一张回到手牌
    //   - 若无"讯"：翻开牌堆顶4张，选择一种颜色，该颜色的牌作为"讯"扣置于武将牌上，弃置其他牌
    // ============================================
    modaiqijian: {
        audio: false,
        nobracket: true,
        trigger: { player: "useCard" },
        filter: function (event, player) {
            //使用锦囊牌（含延时锦囊）时触发
            return get.type2(event.card) == 'trick';
        },
        check: function (event, player) {
            return true;//AI：始终发动（获得讯牌或取回讯牌均有利）
        },
        content: function () {
            "step 0"
            var xunCards = player.getExpansions('modaiqijian');
            if (xunCards.length > 0) {
                //有讯：选一张获得回手牌
                event.hasXun = true;
                if (xunCards.length == 1) {
                    event._result = { bool: true, links: xunCards };
                } else {
                    player.chooseButton(['选择获得一张"讯"', [xunCards, 'card']], true).set('ai', function (button) {
                        return get.value(button.link);
                    });
                }
            } else {
                //无讯：翻开牌堆顶4张
                event.hasXun = false;
                event.cards = get.cards(4);
                game.cardsGotoOrdering(event.cards);
            }
            "step 1"
            if (event.hasXun) {
                //有讯路径：获得选中的讯牌
                if (result.bool && result.links && result.links.length > 0) {
                    player.gain(result.links, player, 'give');
                }
                event.finish();
                return;
            }
            //无讯路径：展示4张牌
            player.showCards(event.cards, get.translation(player) + '发动了【末代旗舰】');
            "step 2"
            //选择一种颜色
            var hasRed = false, hasBlack = false;
            for (var i = 0; i < event.cards.length; i++) {
                if (get.color(event.cards[i]) == 'red') hasRed = true;
                if (get.color(event.cards[i]) == 'black') hasBlack = true;
            }
            var choices = [];
            if (hasRed) choices.push('红色');
            if (hasBlack) choices.push('黑色');
            if (choices.length == 0) {
                //极端情况：4张牌均无颜色，全部弃置
                game.cardsDiscard(event.cards);
                event.finish();
                return;
            }
            if (choices.length == 1) {
                event._result = { control: choices[0] };
            } else {
                player.chooseControl(choices).set('prompt', '选择一种颜色，该颜色的牌作为"讯"').set('ai', function () {
                    //AI：选数量更多的颜色（讯越多越有利）
                    var cards = _status.event.getParent().cards;
                    var red = 0, black = 0;
                    for (var i = 0; i < cards.length; i++) {
                        if (get.color(cards[i]) == 'red') red++;
                        else black++;
                    }
                    return red >= black ? '红色' : '黑色';
                });
            }
            "step 3"
            //按选择的颜色分组：选定颜色→讯，其余→弃置
            var color = (result.control == '红色') ? 'red' : 'black';
            var keep = [], discard = [];
            for (var i = 0; i < event.cards.length; i++) {
                if (get.color(event.cards[i]) == color) keep.push(event.cards[i]);
                else discard.push(event.cards[i]);
            }
            if (keep.length > 0) {
                player.addToExpansion(keep, 'draw').gaintag.add('modaiqijian');
            }
            if (discard.length > 0) {
                game.cardsDiscard(discard);
            }
        },
        intro: {
            //在武将牌上显示当前扣置的讯牌
            content: "expansion",
            markcount: "expansion",
        },
        onremove: function (player, skill) {
            //技能移除时清理残余讯牌
            var cards = player.getExpansions(skill);
            if (cards.length) player.loseToDiscardpile(cards);
        },
    },

    // ============================================
    // SP大淀 - 海天通讯
    // 触发时机：global judge（任意角色判定时，判定牌翻开前）
    // 效果：
    //   - 打出一张"讯"牌替换判定牌
    //   - 当你以任意方式失去所有"讯"后，回复1点体力（子技能监听）
    // ============================================
    haitiantongxun: {
        audio: false,
        nobracket: true,
        trigger: { global: "judge" },
        filter: function (event, player) {
            return player.getExpansions('modaiqijian').length > 0;
        },
        direct: true,
        content: function () {
            "step 0"
            var expansions = player.getExpansions('modaiqijian');
            player.chooseButton(
                [
                    get.translation(trigger.player) + '的' +
                    (trigger.judgestr || '') + '判定为' +
                    get.translation(trigger.player.judging[0]) +
                    '，' + get.prompt('haitiantongxun'),
                    [expansions, 'card']
                ],
                false//可取消
            ).set('ai', function (button) {
                var triggerEvt = _status.event.getTrigger();
                var target = triggerEvt.player;
                var p = get.player();
                var cardScore = triggerEvt.judge(button.link);
                var curScore = triggerEvt.judge(triggerEvt.player.judging[0]);
                var att = get.attitude(p, target);
                if (att > 0) return cardScore - curScore;
                return curScore - cardScore;
            });
            "step 1"
            if (!result.bool || !result.links || !result.links.length) {
                event.finish(); return;
            }
            var xun = result.links[0];
            player.logSkill('haitiantongxun', trigger.player);
            player.respond(xun, 'haitiantongxun', 'highlight', 'noOrdering');
            if (trigger.player.judging[0].clone) {
                trigger.player.judging[0].clone.classList.remove('thrownhighlight');
                game.broadcast(function (card) {
                    if (card.clone) {
                        card.clone.classList.remove('thrownhighlight');
                    }
                }, trigger.player.judging[0]);
                game.addVideo('deletenode', player, get.cardsInfo([trigger.player.judging[0].clone]));
            }
            //旧判定牌弃置
            game.cardsDiscard(trigger.player.judging[0]);
            //讯牌替换为新判定牌
            trigger.player.judging[0] = xun;
            trigger.orderingCards.addArray([xun]);
            game.log(trigger.player, '的判定牌改为', xun);
            game.delay(2);
        },
        //子技能：监听任意方式失去所有讯后回复体力
        group: ["haitiantongxun_recover"],
        subSkill: {
            //失去所有讯牌时回复1点体力
            recover: {
                trigger: {
                    player: ["loseAfter"],
                    global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
                },
                round: 1,
                filter: function (event, player) {
                    //满血不触发（回复无意义）
                    if (player.isHealthy()) return false;
                    //检查本次事件中是否有扩展区牌被移走
                    var evt = event.getl(player);
                    if (!evt || !evt.xs || !evt.xs.length) return false;
                    //还有剩余讯牌则不触发
                    if (player.getExpansions('modaiqijian').length > 0) return false;
                    //确认失去的牌确实包含讯牌（通过gaintag_map快照判断）
                    if (event.name == 'lose') {
                        for (var i in event.gaintag_map) {
                            if (event.gaintag_map[i].includes('modaiqijian')) return true;
                        }
                        return false;
                    }
                    //复合事件：遍历子lose历史
                    return player.hasHistory('lose', function (loseEvt) {
                        if (loseEvt.getParent() != event) return false;
                        for (var i in loseEvt.gaintag_map) {
                            if (loseEvt.gaintag_map[i].includes('modaiqijian')) return true;
                        }
                        return false;
                    });
                },
                forced: true,
                content: function () {
                    player.recover(1);
                },
                sub: true,
            },
        },
    },

    butaihegedehuwei: {
        audio: false,
        nobracket: true,
        trigger: { player: "enterGame", global: "gameStart", },
        forced: true,
        getTargetValue: function (player, target) {
            var attitude = get.attitude(player, target);
            if (attitude <= 0) return -10;
            return attitude + Math.max(0, get.threaten(target) - 1) * 0.4 + Math.max(0, 2 - target.hp) * 0.5;
        },
        filter: function (event, player) {
            return game.hasPlayer(function (current) {
                return current != player;
            });
        },
        content: function () {
            "step 0"
            player.chooseTarget(get.prompt2('butaihegedehuwei'), true, function (card, player, target) {
                return target != player;
            }).set("ai", function (target) {
                return lib.skill.butaihegedehuwei.getTargetValue(_status.event.player, target);
            });
            "step 1"
            if (result.bool && result.targets && result.targets.length > 0) {
                var target = result.targets[0];
                player.storage.butaihegedehuwei_target = target;
                player.markAuto("butaihegedehuwei", [target]);
                player.line(target, "green");
                game.log(player, "选择了", target, "作为护卫目标");
            }
        },
        intro: {
            content: function (storage, player) {
                if (storage && storage.length > 0) {
                    return "正在守护" + get.translation(storage[0]);
                }
                return "";
            },
        },
        group: ["butaihegedehuwei_guard", "butaihegedehuwei_clear", "butaihegedehuwei_nocount"],
        subSkill: {
            //以护卫目标为目标的牌结算后，令其摸一张牌并展示，视为你使用之
            guard: {
                usable: 1,
                audio: false,
                trigger: { global: "useCardAfter" },
                filter: function (event, player) {
                    //防止递归触发
                    if (player.storage.butaihegedehuwei_guarding) return false;
                    var target = player.storage.butaihegedehuwei_target;
                    if (!target || !target.isIn()) return false;
                    return event.targets && event.targets.includes(target);
                },
                prompt: function (event, player) {
                    var target = player.storage.butaihegedehuwei_target;
                    return "不太合格的护卫：是否令" + get.translation(target) + "摸一张牌并展示，然后视为你使用之？";
                },
                check: function (event, player) {
                    var target = player.storage.butaihegedehuwei_target;
                    return get.attitude(player, target) > 0;
                },
                logTarget: function (event, player) {
                    return player.storage.butaihegedehuwei_target;
                },
                content: function () {
                    "step 0"
                    player.storage.butaihegedehuwei_guarding = true;
                    event.huwei_target = player.storage.butaihegedehuwei_target;
                    event.huwei_target.draw();
                    "step 1"
                    //result为摸到的牌数组
                    if (result && result.length > 0) {
                        event.drawnCard = result[0];
                        event.huwei_target.showCards(result, get.translation(event.huwei_target) + "展示了摸到的牌");
                    } else {
                        delete player.storage.butaihegedehuwei_guarding;
                        event.finish();
                    }
                    "step 2"
                    var card = event.drawnCard;
                    var cardObj = { name: card.name, nature: card.nature, isCard: true };
                    if (player.hasUseTarget(cardObj)) {
                        //记录所有角色体力值，用于判断是否造成体力值变动
                        event.hpBefore = {};
                        game.countPlayer(function (current) {
                            event.hpBefore[current.playerid] = current.hp;
                        });
                        //标记不计入上限
                        player.storage.butaihegedehuwei_using = true;
                        player.chooseUseTarget(cardObj, false, "不太合格的护卫：视为使用【" + get.translation(card.name) + "】");
                    } else {
                        delete player.storage.butaihegedehuwei_guarding;
                        event.finish();
                    }
                    "step 3"
                    delete player.storage.butaihegedehuwei_using;
                    //检查是否造成体力值变动
                    var hpChanged = false;
                    if (result && result.bool) {
                        game.countPlayer(function (current) {
                            if (event.hpBefore[current.playerid] !== current.hp) hpChanged = true;
                        });
                    }
                    if (hpChanged && game.hasPlayer(function (current) { return current != player; })) {
                        player.chooseTarget("不太合格的护卫：是否更换护卫目标？", function (card, player, target) {
                            return target != player;
                        }).set("ai", function (target) {
                            return lib.skill.butaihegedehuwei.getTargetValue(_status.event.player, target);
                        });
                    } else {
                        delete player.storage.butaihegedehuwei_guarding;
                        event.finish();
                    }
                    "step 4"
                    if (result.bool && result.targets && result.targets.length > 0) {
                        var newTarget = result.targets[0];
                        player.storage.butaihegedehuwei_target = newTarget;
                        player.unmarkSkill("butaihegedehuwei");
                        player.markAuto("butaihegedehuwei", [newTarget]);
                        player.line(newTarget, "green");
                        game.log(player, "更换护卫目标为", newTarget);
                    }
                    delete player.storage.butaihegedehuwei_guarding;
                },
                sub: true,
                "_priority": 0,
            },
            //护卫目标死亡后清理标记
            clear: {
                audio: false,
                trigger: { global: "dieAfter" },
                forced: true,
                silent: true,
                popup: false,
                filter: function (event, player) {
                    return player.storage.butaihegedehuwei_target && event.player == player.storage.butaihegedehuwei_target;
                },
                content: function () {
                    delete player.storage.butaihegedehuwei_target;
                    player.unmarkSkill("butaihegedehuwei");
                },
                sub: true,
                "_priority": 0,
            },
            //不计入上限 - 拦截useCard事件，设置addCount=false
            nocount: {
                trigger: { player: "useCard" },
                forced: true,
                silent: true,
                popup: false,
                charlotte: true,
                firstDo: true,
                filter: function (event, player) {
                    return player.storage.butaihegedehuwei_using;
                },
                content: function () {
                    trigger.addCount = false;
                },
                sub: true,
                "_priority": 0,
            },
        },
        ai: {
            threaten: 1.3,
        },
        "_priority": 0,
    },
    // ============================================
    // 初春 - 泥头船来啦
    // 触发时机：player phaseJieshuBegin（结束阶段开始时）
    // 效果：
    //   - 将区域内所有牌置入弃牌堆
    //   - 选择一名其他角色
    //   - 该角色区域内每有一张牌与你弃置的牌牌名相同，便受到一点伤害
    // ============================================
    nitouchuanlaila: {
        audio: false,
        nobracket: true,
        limited: true,
        skillAnimation: true,
        animationColor: "water",
        trigger: { player: "phaseJieshuBegin" },
        filter: function (event, player) {
            return player.countCards("hej") > 0;
        },
        check: function (event, player) {
            var myCards = player.getCards("hej");
            var myNames = [];
            var discardCost = 0;
            for (var i = 0; i < myCards.length; i++) {
                myNames.push(myCards[i].name);
                discardCost += Math.max(0, get.value(myCards[i], player));
            }
            //寻找能造成最大伤害的敌方目标
            var bestDamage = 0;
            game.countPlayer(function (current) {
                if (current == player) return;
                if (get.attitude(player, current) >= 0) return;
                var damage = 0;
                var targetCards = current.getCards("hej");
                for (var j = 0; j < targetCards.length; j++) {
                    if (myNames.includes(targetCards[j].name)) damage++;
                }
                if (damage > bestDamage) bestDamage = damage;
            });
            //能造成3+伤害，或2+伤害且自身危急时使用
            if (bestDamage >= 3 && bestDamage * 4 > discardCost * 0.6) return true;
            if (bestDamage >= 2 && player.hp <= 2 && bestDamage * 4 > discardCost * 0.6) return true;
            return false;
        },
        content: function () {
            "step 0"
            player.awakenSkill("nitouchuanlaila");
            //将区域内所有牌置入弃牌堆
            var cards = player.getCards("hej");
            event.discardedNames = [];
            for (var i = 0; i < cards.length; i++) {
                event.discardedNames.push(cards[i].name);
            }
            player.discard(cards);
            "step 1"
            //选择一名其他角色
            player.chooseTarget("泥头船来啦：选择一名其他角色", true, function (card, player, target) {
                return target != player;
            }).set("ai", function (target) {
                var player = _status.event.player;
                var names = _status.event.getParent().discardedNames;
                var damage = 0;
                var targetCards = target.getCards("hej");
                for (var i = 0; i < targetCards.length; i++) {
                    if (names.includes(targetCards[i].name)) damage++;
                }
                return damage * (-get.attitude(player, target));
            });
            "step 2"
            if (result.bool && result.targets && result.targets.length > 0) {
                var target = result.targets[0];
                player.line(target, "fire");
                //计算匹配的牌数量
                var targetCards = target.getCards("hej");
                var damage = 0;
                for (var i = 0; i < targetCards.length; i++) {
                    if (event.discardedNames.includes(targetCards[i].name)) damage++;
                }
                if (damage > 0) {
                    game.log(target, "区域内有", "#g" + damage, "张牌与", player, "弃置的牌牌名相同");
                    target.damage(damage);
                } else {
                    game.log(target, "区域内没有与", player, "弃置的牌牌名相同的牌");
                }
            }
        },
        ai: {
            order: 1,
            result: { player: 1 },
        },
        "_priority": 0,
    },
    guankanpaidui: {
        audio: 2,
        enable: 'phaseUse',
        locked: true,
        filter: function (event, player) {
            return Array.isArray(event.guankanpaidui);
        },
        onChooseToUse: function (event) {
            if (game.online || !event.player.hasSkill('guankanpaidui')) return;
            var cards = [];
            for (var i = 0; i < 7; i++) {
                var card = ui.cardPile.childNodes[i];
                if (card) cards.push(card);
                else break;
            }
            event.set('guankanpaidui', cards);
        },
        chooseButton: {
            dialog: function (event) {
                var dialog = ui.create.dialog('观看牌堆', 'hidden');
                if (event.guankanpaidui && event.guankanpaidui.length) dialog.add(event.guankanpaidui);
                else dialog.addText('牌堆无牌');
                for (var i of dialog.buttons) {
                    i.classList.add('noclick');
                }
                dialog.buttons.length = 0;
                return dialog;
            },
            filter: function () {
                return false;
            },
        },
    },
    zhiyuanhangmu: {
        audio: false,
        trigger: { player: "useCardAfter" },
        forced: true,
        filter: function (event, player) {
            var type = get.type(event.card);
            if (!type) return false;
            var storage = player.storage.zhiyuanhangmu || [];
            return !storage.includes(type);
        },
        content: function () {
            "step 0"
            var type = get.type(trigger.card);
            if (!player.storage.zhiyuanhangmu) player.storage.zhiyuanhangmu = [];
            player.storage.zhiyuanhangmu.push(type);
            player.markSkill("zhiyuanhangmu");
            //检查是否集齐三种类型
            if (player.storage.zhiyuanhangmu.length >= 3) {
                var gainType = type;
                delete player.storage.zhiyuanhangmu;
                player.unmarkSkill("zhiyuanhangmu");
                var cardToGain = get.cardPile2(function (card) {
                    return get.type(card) == gainType;
                });
                if (cardToGain) {
                    player.gain(cardToGain, "gain2");
                    game.log(player, "集齐三种类型，获得了", cardToGain);
                }
            }
        },
        intro: {
            content: function (storage, player) {
                if (storage && storage.length > 0) {
                    var typeNames = {
                        "basic": "基本牌",
                        "trick": "锦囊牌",
                        "delay": "延时锦囊牌",
                        "equip": "装备牌",
                    };
                    var names = [];
                    for (var i = 0; i < storage.length; i++) {
                        names.push(typeNames[storage[i]] || storage[i]);
                    }
                    return "已记录：" + names.join("、");
                }
                return "未记录任何类型";
            },
        },
        ai: {
            threaten: 1.2,
        },
        "_priority": 0,
    },
    //待机 - 锁定技，你不是其他角色使用牌的合法目标；你的第一个回合开始时，失去此技能
    daiji: {
        audio: false,
        locked: true,
        mark: true,
        marktext: "待",
        intro: {
            content: "你不是其他角色使用牌的合法目标",
        },
        //你不是其他角色使用牌的合法目标
        mod: {
            targetEnabled: function (card, player, target) {
                if (player != target) return false;
            },
        },
        //你的第一个回合开始时，失去此技能
        trigger: { player: "phaseBegin" },
        forced: true,
        content: function () {
            player.removeSkill("daiji");
        },
        ai: {
            threaten: 0.3,
        },
        "_priority": 0,
    },
    //运输 - 出牌阶段，你可以将X+1张牌当作【补给】使用（X为本阶段内此技能的使用次数）
    yunshu: {
        audio: false,
        enable: "phaseUse",
        viewAs: { name: "ewaibuji9" },
        filterCard: true,
        position: "hes",
        selectCard: function () {
            var player = _status.event.player;
            var num = player.getStat("skill").yunshu || 0;
            return num + 1;
        },
        filter: function (event, player) {
            if (!lib.card.ewaibuji9) return false;
            var num = player.getStat("skill").yunshu || 0;
            return player.countCards("hes") >= num + 1;
        },
        check: function (card) {
            var player = _status.event.player;
            var num = player.getStat("skill").yunshu || 0;
            //第一次使用（1换2）收益高，后续递减
            if (num == 0) return 7 - get.value(card);
            if (num == 1) return 5 - get.value(card);
            return 2 - get.value(card);
        },
        ai: {
            order: 9,
            result: { player: 1 },
        },
        "_priority": 0,
    },
    //夜战引导 - 出牌阶段结束时，置全部手牌于武将牌上并翻面，获得锦囊免疫，武将牌上的牌可当无懈可击使用或打出
    yezhanyindao: {
        audio: false,
        nobracket: true,
        trigger: { player: "phaseUseAfter" },
        filter: function (event, player) {
            return player.countCards("h") > 0;
        },
        check: function (event, player) {
            if (player.isTurnedOver()) return true;
            var lowValueCards = player.countCards("h", function (card) {
                return get.value(card, player) <= 4;
            });
            var hostilePlayers = game.countPlayer(function (current) {
                return current != player && get.attitude(player, current) < 0 && current.countCards("h") > 0;
            });
            if (player.hp <= 1) return lowValueCards >= 1 && hostilePlayers >= 1;
            return player.hp <= 2 && lowValueCards >= 2 && hostilePlayers >= 2;
        },
        content: function () {
            "step 0"
            var cards = player.getCards("h");
            player.loseToSpecial(cards, 'yezhanyindao', player).visible = true;
            player.markSkill("yezhanyindao");
            "step 1"
            player.turnOver();
            player.addSkill('yezhanyindao_immune');
        },
        onremove: function (player, skill) {
            var cards = player.getCards('s', function (card) { return card.hasGaintag('yezhanyindao'); });
            if (cards.length) player.loseToDiscardpile(cards);
        },
        intro: {
            content: function (storage, player) {
                var cards = player.getCards('s', function (card) { return card.hasGaintag('yezhanyindao'); });
                if (cards.length > 0) {
                    return '武将牌上的牌：' + get.translation(cards);
                }
                return '武将牌上没有牌';
            },
        },
        group: "yezhanyindao_wuxie",
        subSkill: {
            //视为无懈可击使用或打出
            wuxie: {
                enable: "chooseToUse",
                filterCard: function (card) {
                    return true;
                },
                position: "s",
                viewAs: {
                    name: "wuxie",
                },
                filter: function (event, player) {
                    return player.getCards('s').length > 0;
                },
                viewAsFilter: function (player) {
                    return player.getCards('s').length > 0;
                },
                prompt: "将一张武将牌上的牌当无懈可击使用或打出",
                sub: true,
                ai: {
                    basic: {
                        useful: [6, 4, 3],
                        value: [6, 4, 3],
                    },
                    result: {
                        player: 1,
                    },
                    expose: 0.2,
                },
            },
            //锦囊牌免疫（临时技能，直到下一回合开始时移除）
            immune: {
                charlotte: true,
                mod: {
                    targetEnabled: function (card, player, target) {
                        if (get.type(card) == "trick" || get.type(card) == "delay") return false;
                    },
                },
                trigger: { player: "phaseBegin" },
                forced: true,
                direct: true,
                content: function () {
                    player.removeSkill('yezhanyindao_immune');
                },
                sub: true,
            },
        },
        "_priority": 0,
    },
    //英雄之家 - 限定技，出牌阶段，横置至多4名同血量角色和自己，弃全部手牌，对自己造成1点雷击伤害，濒死时其他人不能用桃和酒救
    yingxiongzhijia: {
        global: "yingxiongzhijia_nosave",
        audio: false,
        limited: true,
        enable: "phaseUse",
        skillAnimation: true,
        animationColor: "thunder",
        nobracket: true,
        multitarget: true,
        multiline: true,
        filter: function (event, player) {
            return !player.storage.yingxiongzhijia;
        },
        filterTarget: function (card, player, target) {
            return target != player && target.hp == player.hp;
        },
        check(event, player) {
            var num = game.countPlayer(function (current) { return player != current && get.attitude(player, current) < 0 && (current.isLinked() || current.hp == player.hp) });
            return num >= game.countPlayer(function (current) { return get.attitude(player, current) < 0 }) / 2 + 1;
        },

        selectTarget: [0, 4],
        content: function () {
            "step 0"
            player.awakenSkill("yingxiongzhijia");
            player.storage.yingxiongzhijia = true;
            //横置目标
            for (var i = 0; i < targets.length; i++) {
                if (!targets[i].isLinked()) targets[i].link();
            }
            //横置自己
            if (!player.isLinked()) player.link();
            "step 1"
            //弃置全部手牌
            var hs = player.getCards("h");
            if (hs.length > 0) player.discard(hs);
            "step 2"
            //对自己造成一点雷击伤害，标记nosave
            player.storage.yingxiongzhijia_nosave = true;
            player.damage(3, 'thunder');
            "step 3"
            delete player.storage.yingxiongzhijia_nosave;
        },
        ai: {
            order: 1,
            result: {
                player: -10,
                target: -8,
            },
        },
        "_priority": 0,
    },
    yingxiongzhijia_nosave: {
        mod: {
            cardSavable: function (card, player, target) {
                if (!target || player == target) return;
                if (target.getStorage("yingxiongzhijia_nosave") == true) {
                    if (card.name == 'tao' || card.name == 'kuaixiu9') return false;
                }
            },
        },
    },
    //集火攻击 - 使用伤害类牌指定装备栏有牌的目标时，伤害+X并令X张装备失效（X=装备数/2向下取整，最低1）
    jihuogongji: {
        audio: false,
        trigger: { player: "useCardToPlayered" },
        filter: function (event, player) {
            if (!event.card || !get.tag(event.card, 'damage')) return false;
            return event.target && event.target.countCards("e") > 0;
        },
        check: function (event, player) {
            return get.attitude(player, event.target) <= 0;
        },
        logTarget: "target",
        prompt2: function (event, player) {
            var target = event.target;
            var equipNum = target.countCards("e");
            var x = Math.max(1, Math.floor(equipNum / 2));
            return "令此牌对" + get.translation(target) + "的伤害+" + x + "，并令其" + x + "张装备牌本回合失效";
        },
        content: function () {
            "step 0"
            var target = trigger.target;
            var equipNum = target.countCards("e");
            var x = Math.max(1, Math.floor(equipNum / 2));
            event.jihuoX = x;
            event.jihuoTarget = target;
            //记录伤害加成，存 cardid 防止跨牌结算（不在 storage 中持有 card 引用）
            if (!player.storage.jihuogongji_pending) player.storage.jihuogongji_pending = {};
            player.storage.jihuogongji_pending[target.playerid] = { num: x, cardid: trigger.card.cardid };
            //选择要失效的装备
            if (target.countCards("e") <= x) {
                event.selectedCards = target.getCards("e");
            } else {
                player.choosePlayerCard(target, "e", x, true, "集火攻击：选择" + x + "张装备牌令其本回合失效").set("ai", function (button) {
                    var subtype = get.subtype(button);
                    if (subtype == "equip2") return 5;
                    if (subtype == "equip1") return 4;
                    if (subtype == "equip3") return 3;
                    if (subtype == "equip4") return 2;
                    return 1;
                });
            }
            "step 1"
            var cards = event.selectedCards || (result.bool ? result.cards : null);
            if (!cards || cards.length == 0) return;
            var target = event.jihuoTarget;
            //收集被选装备的技能并禁用
            var equipSkills = [];
            for (var i = 0; i < cards.length; i++) {
                var cardInfo = get.info(cards[i], false);
                if (cardInfo && cardInfo.skills) {
                    equipSkills = equipSkills.concat(cardInfo.skills);
                }
            }
            if (equipSkills.length > 0) {
                if (!target.storage.jihuogongji_keys) target.storage.jihuogongji_keys = [];
                var disableKey = "R_jihuo_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
                target.disableSkill(disableKey, equipSkills);
                target.storage.jihuogongji_keys.push(disableKey);
                target.addTempSkill("jihuogongji_restore", { global: "phaseEnd" });
                var cardNames = [];
                for (var i = 0; i < cards.length; i++) {
                    cardNames.push(get.translation(cards[i]));
                }
                game.log(target, "的", "#g" + cardNames.join("、"), "本回合失效");
            }
        },
        group: ["jihuogongji_damage", "jihuogongji_clean"],
        subSkill: {
            //伤害加成子技能 - 来源造成伤害时检查是否有加成
            damage: {
                trigger: { source: "damageBegin1" },
                forced: true,
                silent: true,
                popup: false,
                filter: function (event, player) {
                    var pending = player.storage.jihuogongji_pending;
                    if (!pending || !pending[event.player.playerid]) return false;
                    return event.card && event.card.cardid == pending[event.player.playerid].cardid;
                },
                content: function () {
                    var bonus = player.storage.jihuogongji_pending[trigger.player.playerid].num;
                    trigger.num += bonus;
                    game.log(player, "的【集火攻击】令伤害+" + bonus);
                    delete player.storage.jihuogongji_pending[trigger.player.playerid];
                    if (Object.keys(player.storage.jihuogongji_pending).length == 0) {
                        delete player.storage.jihuogongji_pending;
                    }
                },
                sub: true,
                "_priority": 0,
            },
            //用牌结束后清理残留的加成标记（目标闪避等情况）
            clean: {
                trigger: { player: "useCardAfter" },
                forced: true,
                silent: true,
                popup: false,
                filter: function (event, player) {
                    return !!player.storage.jihuogongji_pending;
                },
                content: function () {
                    delete player.storage.jihuogongji_pending;
                },
                sub: true,
                "_priority": 0,
            },
            //装备恢复子技能 - 回合结束时恢复被禁用的装备技能
            restore: {
                charlotte: true,
                onremove: function (player) {
                    if (player.storage.jihuogongji_keys) {
                        for (var i = 0; i < player.storage.jihuogongji_keys.length; i++) {
                            player.enableSkill(player.storage.jihuogongji_keys[i]);
                        }
                        delete player.storage.jihuogongji_keys;
                    }
                },
                sub: true,
            },
        },
        ai: {
            threaten: 1.5,
        },
        "_priority": 0,
    },
    //改造 - 火控雷达，准备阶段废弃装备栏获取装备牌
    gaizao: {
        audio: false,
        trigger: { player: "phaseZhunbei" },
        filter: function (event, player) {
            for (var i = 2; i <= 5; i++) {
                if (!player.isDisabled("equip" + i)) return true;
            }
            return false;
        },
        check: function (event, player) {
            //有空栏位时直接用
            for (var i = 2; i <= 5; i++) {
                if (!player.isDisabled("equip" + i) && !player.getEquip("equip" + i)) return true;
            }
            //只剩最后一个非武器栏位时不用
            var available = 0;
            for (var i = 2; i <= 5; i++) {
                if (!player.isDisabled("equip" + i)) available++;
            }
            return available >= 2;
        },
        content: function () {
            "step 0"
            var controls = [];
            event.controlMap = {};
            var slotLabels = { equip2: "防具栏", equip3: "防御坐骑栏", equip4: "攻击坐骑栏", equip5: "宝物栏" };
            for (var i = 2; i <= 5; i++) {
                var slot = "equip" + i;
                if (!player.isDisabled(slot)) {
                    var label = slotLabels[slot];
                    var equip = player.getEquip(slot);
                    if (equip) label += "（" + get.translation(equip) + "）";
                    controls.push(label);
                    event.controlMap[label] = slot;
                }
            }
            event.controlList = controls.slice();
            player.chooseControl(controls, "cancel2")
                .set("prompt", "改造：选择废弃一个装备栏")
                .set("ai", function () {
                    var evt = _status.event.getParent();
                    var map = evt.controlMap;
                    var list = evt.controlList;
                    var player = evt.player;
                    //优先选空栏位
                    for (var i = 0; i < list.length; i++) {
                        var slot = map[list[i]];
                        if (!player.getEquip(slot)) return list[i];
                    }
                    //否则选最低价值装备的栏位
                    var minVal = Infinity, minLabel = list[0];
                    for (var i = 0; i < list.length; i++) {
                        var equip = player.getEquip(map[list[i]]);
                        if (equip) {
                            var val = get.value(equip);
                            if (val < minVal) { minVal = val; minLabel = list[i]; }
                        }
                    }
                    return minLabel;
                });
            "step 1"
            if (result.control == "cancel2") {
                event.finish();
                return;
            }
            event.chosenSlot = event.controlMap[result.control];
            if (!event.chosenSlot) {
                event.finish();
                return;
            }
            //若栏位内有装备，置入手牌
            var equip = player.getEquip(event.chosenSlot);
            if (equip) {
                player.gain(equip, player, "gain2");
            }
            "step 2"
            //废弃该装备栏
            player.disableEquip(event.chosenSlot);
            "step 3"
            //从牌堆和弃牌堆中获得一张装备牌
            var card = get.cardPile2(function (c) {
                return get.type(c) == "equip";
            });
            if (card) {
                event.gainedCard = card;
                player.gain(card, "gain2", "log");
            } else {
                event.finish();
            }
            "step 4"
            //栏位已废除或无法装备时留在手牌，不能把牌用掉后静默消失
            if (event.gainedCard && player.getCards("h").includes(event.gainedCard) && player.canEquip(event.gainedCard, true) && player.canUse(event.gainedCard, player)) {
                player.useCard(event.gainedCard, player);
            }
        },
        ai: {
            threaten: 1.3,
        },
        "_priority": 0,
    },
    //试验 - 装备牌视为速射炮置入目标装备栏，摸牌；离开时恢复原名，摸牌
    shiyan: {
        audio: false,
        enable: "phaseUse",
        usable: 1,
        filterCard: function (card) {
            return get.type(card) == "equip" && !card.classList.contains("feichu");
        },
        position: "he",
        filterTarget: function (card, player, target) {
            return !target.isDisabled("equip1");
        },
        discard: false,
        delay: false,
        check: function (card) {
            return 8 - get.value(card);
        },
        content: function () {
            "step 0"
            var card = cards[0];
            var target = targets[0];
            //保存原始牌名，用于后续恢复（只存 playerid，避免在 card.storage 中持有 player 引用）
            card.storage = card.storage || {};
            card.storage.shiyan_original = card.name;
            card.storage.shiyan_owner = player.playerid;
            //变更为速射炮
            card.name = "sushepao9";
            player.line(target, "green");
            player.addSkill("shiyan_track");
            target.equip(card);
            "step 1"
            player.draw();
        },
        ai: {
            order: 8,
            result: {
                target: function (player, target) {
                    if (get.attitude(player, target) > 0) {
                        if (target.hasSha && target.hasSha()) return 3;
                        return 1.5;
                    }
                    return 0;
                },
            },
        },
        "_priority": 0,
    },
    //试验 子技能 - 牌离开武器栏后恢复原名并摸牌
    shiyan_track: {
        trigger: {
            global: ["loseAfter", "loseAsyncAfter"],
        },
        forced: true,
        silent: true,
        popup: false,
        filter: function (event, player) {
            if (!event.getl) return false;
            var players = game.players.concat(game.dead);
            for (var i = 0; i < players.length; i++) {
                var lost = event.getl(players[i]);
                if (!lost || !lost.es || !lost.es.length) continue;
                for (var j = 0; j < lost.es.length; j++) {
                    var card = lost.es[j];
                    if (card.storage && card.storage.shiyan_original && card.storage.shiyan_owner == player.playerid) {
                        return true;
                    }
                }
            }
            return false;
        },
        content: function () {
            var count = 0;
            var players = game.players.concat(game.dead);
            for (var i = 0; i < players.length; i++) {
                var lost = trigger.getl(players[i]);
                if (!lost || !lost.es || !lost.es.length) continue;
                for (var j = 0; j < lost.es.length; j++) {
                    var card = lost.es[j];
                    if (card.storage && card.storage.shiyan_original && card.storage.shiyan_owner == player.playerid) {
                        game.log(card, "恢复为", "#g【" + get.translation(card.storage.shiyan_original) + "】");
                        card.name = card.storage.shiyan_original;
                        delete card.storage.shiyan_original;
                        delete card.storage.shiyan_owner;
                        count++;
                    }
                }
            }
            if (count > 0) player.draw(count);
        },
        sub: true,
        "_priority": 0,
    },
    //6英寸高平 - 杀视为制空权（无懈可击）使用或打出
    liucungaoping: {
        audio: false,
        nobracket: true,
        enable: ["chooseToUse", "chooseToRespond"],
        filterCard: function (card) {
            return card.name == "sha" || card.name == "sheji9";
        },
        position: "hs",
        viewAs: { name: "wuxie" },
        prompt: "将一张杀当制空权使用",
        check: function (card) {
            return 6 - get.value(card);
        },
        hiddenCard: function (player, name) {
            if (name == "wuxie") return player.countCards("hs", "sha") > 0;
        },
        ai: {
            order: 1,
            respondWuxie: true,
            skillTagFilter: function (player, tag) {
                if (tag == "respondWuxie") return player.countCards("hs", "sha") > 0;
            },
            result: { player: 1 },
        },
        "_priority": 0,
    },
    //赫尔戈兰湾的初阵 - 锁定技，回合结束展示本回合进入弃牌堆的牌，选目标置换后使用杀和决斗
    hewanchuzhen: {
        audio: false,
        nobracket: true,
        locked: true,
        forced: true,
        trigger: { player: "phaseEnd" },
        discardedCards() {
            const cards = [];
            for (const event of game.getGlobalHistory('cardMove')) {
                if (event.name !== 'cardsDiscard' && !(event.name === 'lose' && event.position === ui.discardPile)) continue;
                for (const card of event.cards || []) if (get.position(card, true) === 'd') cards.add(card);
            }
            return cards;
        },
        filter: function () { return lib.skill.hewanchuzhen.discardedCards().length > 0; },
        content: function () {
            "step 0"
            var cards = lib.skill.hewanchuzhen.discardedCards();
            if (cards.length == 0) {
                event.finish();
                return;
            }
            event.discardCards = cards;
            player.showCards(cards, get.translation(player) + "发动了【赫尔戈兰湾的初阵】");
            game.delayx(2);
            "step 1"
            //选择一名角色
            player.chooseTarget("赫尔戈兰湾的初阵：选择一名角色", true).set("ai", function (target) {
                var player = _status.event.player;
                var att = get.attitude(player, target);
                if (_status.event.hasAttackCard) return -att + 5;
                return att + 5;
            }).set("hasAttackCard", event.discardCards.some(function (card) {
                return card.name == "sha" || card.name == "juedou" || card.name == "sheji9" || card.name == "juedouba9";
            }));
            "step 2"
            if (!result.bool || !result.targets || !result.targets.length) {
                event.finish();
                return;
            }
            event.target = result.targets[0];
            player.line(event.target, "green");
            var target = event.target;
            var handCount = target.countCards("h");
            var swapNum = Math.min(handCount, event.discardCards.length);
            event.swapNum = swapNum;
            if (swapNum > 0) {
                //目标选择等量手牌用于置换
                target.chooseCard("赫尔戈兰湾的初阵：选择" + swapNum + "张手牌进行置换", swapNum, true).set("ai", function (card) {
                    return 5 - get.value(card);
                });
            }
            "step 3"
            if (event.swapNum == 0) {
                event.goto(6);
                return;
            }
            if (!result.bool || !result.cards || !result.cards.length) {
                event.goto(6);
                return;
            }
            event.handCardsToGive = result.cards;
            //目标选择等量弃牌堆中的牌作为新手牌
            if (event.discardCards.length > event.swapNum) {
                event.target.chooseCardButton("赫尔戈兰湾的初阵：选择" + event.swapNum + "张牌", event.swapNum, true, event.discardCards).set("ai", function (button) {
                    var card = button.link;
                    //AI倾向于拿走杀和决斗，阻止对方使用
                    if (card.name == 'sha' || card.name == 'juedou' || card.name == 'sheji9' || card.name == 'juedouba9') return 10;
                    return get.value(card);
                });
            } else {
                event.directTake = event.discardCards.slice();
            }
            "step 4"
            var takenCards = event.directTake || (result.bool && result.links) || [];
            if (!takenCards.length) {
                event.goto(6);
                return;
            }
            event.takenCards = takenCards;
            //更新剩余牌列表：移除被拿走的牌，加入目标给出的手牌
            for (var i = 0; i < takenCards.length; i++) {
                event.discardCards.remove(takenCards[i]);
            }
            event.discardCards.addArray(event.handCardsToGive);
            //目标弃置手牌
            event.target.discard(event.handCardsToGive);
            "step 5"
            //目标获得选择的牌
            event.target.gain(event.takenCards, "gain2");
            "step 6"
            //从剩余牌中找出仍在弃牌堆的杀和决斗
            var target = event.target;
            if (!target || !target.isIn() || !player.isIn()) {
                event.finish();
                return;
            }
            var useCards = event.discardCards.filter(function (card) {
                return get.position(card) == 'd' && (card.name == 'sha' || card.name == 'sheji9' || card.name == 'juedouba9' || card.name == 'juedou');
            });
            event.useCards = useCards;
            event.useIndex = 0;
            "step 7"
            //依次对目标使用剩余的杀和决斗
            if (event.useIndex >= event.useCards.length || !event.target.isIn() || !player.isIn()) {
                event.finish();
                return;
            }
            var card = event.useCards[event.useIndex];
            event.useIndex++;
            if (get.position(card) == 'd' && event.target.isIn()) {
                player.useCard({ name: card.name, nature: card.nature, cards: [card], isCard: true }, event.target);
            }
            if (event.useIndex < event.useCards.length) {
                event.redo();
            }
        },
        ai: {
            threaten: 1.5,
        },
        "_priority": 0,
    },
    //你在玩火 - 转换技
    nizaiwanhuo: {
        audio: false,
        nobracket: true,
        zhuanhuanji: true,
        mark: true,
        marktext: "☯",
        init: function (player) {
            if (typeof player.storage.nizaiwanhuo === 'undefined') player.storage.nizaiwanhuo = false;
        },
        intro: {
            content: function (storage, player) {
                if (player.storage.nizaiwanhuo) return '阴：你成为【杀】或【决斗】的唯一目标时，你将手牌弃至一张，令此牌无效，然后其本回合内不能对你使用【杀】或【决斗】。';
                return '阳：你使用【杀】或【决斗】指定唯一目标时，你将你和目标的手牌调整至上限。';
            },
        },
        group: ["nizaiwanhuo_yang", "nizaiwanhuo_yin"],
        subSkill: {
            //阳：使用杀/决斗指定唯一目标时，调整双方手牌至上限
            yang: {
                audio: false,
                trigger: { player: "useCardToPlayered" },
                filter: function (event, player) {
                    if (player.storage.nizaiwanhuo) return false;
                    return (event.card.name == 'sha' || event.card.name == 'juedou') && event.targets.length == 1;
                },
                check: function (event, player) {
                    return true;
                },
                logTarget: "target",
                prompt2: function (event, player) {
                    return "将你和" + get.translation(event.target) + "的手牌调整至手牌上限";
                },
                content: function () {
                    "step 0"
                    player.storage.nizaiwanhuo = true;
                    player.markSkill("nizaiwanhuo");
                    var target = trigger.target;
                    event.target = target;
                    //双方手牌不足上限时摸牌
                    var playerLimit = player.getHandcardLimit();
                    if (player.countCards("h") < playerLimit) {
                        player.drawTo(playerLimit);
                    }
                    var targetLimit = target.getHandcardLimit();
                    if (target.countCards("h") < targetLimit) {
                        target.drawTo(targetLimit);
                    }
                    "step 1"
                    //玩家手牌超过上限时弃牌
                    var playerLimit = player.getHandcardLimit();
                    var excess = player.countCards("h") - playerLimit;
                    if (excess > 0) {
                        player.chooseToDiscard("你在玩火：弃置" + excess + "张手牌至手牌上限", excess, true).set("ai", function (card) {
                            return 5 - get.value(card);
                        });
                    }
                    "step 2"
                    //目标手牌超过上限时弃牌
                    var target = event.target;
                    var targetLimit = target.getHandcardLimit();
                    var excess = target.countCards("h") - targetLimit;
                    if (excess > 0) {
                        target.chooseToDiscard("你在玩火：弃置" + excess + "张手牌至手牌上限", excess, true).set("ai", function (card) {
                            return 5 - get.value(card);
                        });
                    }
                },
                sub: true,
                "_priority": 0,
            },
            //阴：成为杀/决斗的唯一目标时，弃至一张手牌，令牌无效，禁止对方使用杀/决斗
            yin: {
                audio: false,
                trigger: { target: "useCardToTarget" },
                filter: function (event, player) {
                    if (!player.storage.nizaiwanhuo) return false;
                    return (event.card.name == 'sha' || event.card.name == 'juedou') && event.targets.length == 1;
                },
                check: function (event, player) {
                    var handCount = player.countCards("h");
                    if (handCount <= 2) return true;
                    if (player.hp <= 1) return true;
                    if (player.hp <= 2 && handCount <= 3) return true;
                    return false;
                },
                logTarget: "player",
                prompt2: function (event, player) {
                    return "弃置手牌至一张，令" + get.translation(event.card) + "无效，且" + get.translation(event.player) + "本回合不能对你使用杀和决斗";
                },
                content: function () {
                    "step 0"
                    player.storage.nizaiwanhuo = false;
                    player.markSkill("nizaiwanhuo");
                    //弃置手牌至一张
                    var handCount = player.countCards("h");
                    if (handCount > 1) {
                        player.chooseToDiscard("你在玩火：弃置手牌至一张", handCount - 1, true).set("ai", function (card) {
                            return 7 - get.value(card);
                        });
                    }
                    "step 1"
                    //令此牌无效
                    if (trigger.excluded) {
                        trigger.excluded.add(player);
                    } else if (trigger.targets) {
                        trigger.targets.remove(player);
                    }
                    game.log(trigger.card, "对", player, "无效");
                    //禁止来源本回合对你使用杀和决斗
                    //注：targetEnabled 的 mod 从 target 的技能查询，故把 ban 加在 player 自己身上，记录被禁用的 source 列表
                    var source = trigger.player;
                    if (!player.storage.nizaiwanhuo_ban) player.storage.nizaiwanhuo_ban = [];
                    player.storage.nizaiwanhuo_ban.add(source.playerid);
                    player.addTempSkill("nizaiwanhuo_ban", { global: "phaseAfter" });
                },
                sub: true,
                "_priority": 0,
            },
            //禁止对特定角色使用杀/决斗的临时技能
            ban: {
                charlotte: true,
                onremove: function (player) {
                    delete player.storage.nizaiwanhuo_ban;
                },
                mod: {
                    targetEnabled: function (card, player, target) {
                        if ((card.name == 'sha' || card.name == 'juedou') &&
                            target.storage.nizaiwanhuo_ban &&
                            target.storage.nizaiwanhuo_ban.includes(player.playerid)) {
                            return false;
                        }
                    },
                },
                sub: true,
            },
        },
        ai: {
            threaten: 1.3,
        },
        "_priority": 0,
    },
    //先辈 - 出牌阶段，牌堆顶的牌对你可见，你可以使用此牌，若造成伤害则技能失效至本回合结束
    xianbei: {
        usable: 3,
        audio: false,
        enable: "phaseUse",
        filter: function (event, player) {
            return !player.hasSkill("xianbei_off") && ui.cardPile && ui.cardPile.childNodes.length > 0;
        },
        aiOpportunity(card, player, choose) {
            return game.filterPlayer(target => player.canUse(card, target, null, choose))
                .map(target => [target, get.effect(target, card, player, player), get.effect_use(target, card, player, player)]);
        },
        returnTop(event, player) {
            const card = event.topCard;
            card.fix();
            ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
            game.updateRoundNumber();
            const choose = event.getParent('chooseToUse');
            const phase = choose.getParent?.('phaseUse');
            if (phase?.player !== player) return;
            const opportunity = lib.skill.xianbei.aiOpportunity(card, player, choose);
            phase.xianbeiRefusal = { card, shuffle: game.shuffleNumber, opportunity };
        },
        content: function () {
            "step 0"
            //取出牌堆顶的牌并展示
            var cards = get.cards(1);
            event.topCard = cards[0];
            game.cardsGotoOrdering(cards);
            player.showCards([event.topCard], get.translation(player) + "发动了【先辈】");
            "step 1"
            var card = event.topCard;
            if (player.hasUseTarget(card)) {
                event.damageBefore = player.getHistory("sourceDamage").length;
                player.chooseUseTarget(card);
            } else {
                lib.skill.xianbei.returnTop(event, player);
                event.finish();
            }
            "step 2"
            if (result && result.bool) {
                //使用了此牌，检查是否造成了伤害
                var damageAfter = player.getHistory("sourceDamage").length;
                if (damageAfter > event.damageBefore) {
                    player.addTempSkill("xianbei_off", "phaseEnd");
                }
            } else {
                lib.skill.xianbei.returnTop(event, player);
            }
        },
        subSkill: {
            //技能失效标记
            off: {
                charlotte: true,
                sub: true,
            },
        },
        ai: {
            order(item, player) {
                const choose = _status.event;
                const refusal = choose.getParent('phaseUse')?.xianbeiRefusal;
                // 牌顶只比较已亮出过的实体引用，不读取新牌的牌面。
                if (!refusal || refusal.card !== ui.cardPile.firstChild || refusal.shuffle !== game.shuffleNumber) return 10;
                const current = lib.skill.xianbei.aiOpportunity(refusal.card, player, choose);
                if (current.length !== refusal.opportunity.length) return 10;
                return current.every((entry, i) => entry.every((value, j) => Object.is(value, refusal.opportunity[i][j]))) ? 0 : 10;
            },
            result: { player: 1 },
        },
        "_priority": 0,
    },
    //突击 - 结束阶段，未造成伤害则选择：翻面使用漫长一役，或弃牌使用紧急修理
    tuji: {
        audio: false,
        aiDiscardCost(card, player) {
            // 与 get.effect 的阵营加权单位对齐；保留低血时的救命牌。
            const name = get.name(card, player);
            const rescue = player.hp <= 2 && ['tao', 'jiu', 'kuaixiu9', 'zziqi9'].includes(name) ? 2 : 0;
            return (Math.max(0, get.value(card, player)) / 5 + rescue) * get.attitude(player, player);
        },
        aiChoice(player) {
            const assault = { name: 'manchangyiyi9', isCard: true };
            const repair = { name: 'jingjixiuli9', isCard: true };
            const assaultTargets = lib.card[assault.name] ? game.filterPlayer(target => player.canUse(assault, target, null, true)) : [];
            const flipValue = (player.isTurnedOver() ? 1 : -1) * 1.8 * get.attitude(player, player);
            let assaultValue = assaultTargets.length ? flipValue : -Infinity;
            for (const target of assaultTargets) {
                // 先采用牌自身对抗性（如藤甲），再按目标可能打出的杀折算伤害。
                const effect = get.effect(target, assault, player, player);
                if (!effect || target.hasSkillTag('notrick') || player.hasSkillTag('notricksource')) continue;
                const att = get.attitude(player, target);
                const damage = get.damageEffect(target, player, player);
                const willing = get.damageEffect(target, player, target) < 0;
                const odds = willing ? target.mayHaveSha(player, 'respond', null, 'odds') : 0;
                // 逼出一张杀仍有收益/代价，但不能算作命中。
                const responseValue = -att * 0.35;
                const lethalRisk = att > 0 && damage < 0 && target.hp <= 1 && !target.hujia ? att * (target.isZhu ? 6 : 3) : 0;
                assaultValue += (damage - lethalRisk) * (1 - odds) + responseValue * odds;
            }
            const costs = player.getCards('he', card => lib.filter.cardDiscardable(card, player, 'tuji'));
            const repairTargets = lib.card[repair.name] ? game.filterPlayer(target => player.canUse(repair, target, null, true)) : [];
            let repairValue = -Infinity;
            if (costs.length && repairTargets.length) {
                repairValue = -Math.min(...costs.map(card => lib.skill.tuji.aiDiscardCost(card, player)));
                for (const target of repairTargets) {
                    if (target.isDamaged() && get.effect(target, repair, player, player)) {
                        repairValue += get.recoverEffect(target, player, player);
                    }
                }
            }
            if (repairValue > 0 && repairValue >= assaultValue) return '选项二';
            return assaultValue > 0 ? '选项一' : 'cancel2';
        },
        trigger: { player: "phaseJieshuBegin" },
        filter: function (event, player) {
            if (player.getHistory("sourceDamage").length > 0) return false;
            return game.hasPlayer(function (current) { return current != player; }) || player.countCards("he") > 0;
        },
        content: function () {
            "step 0"
            player.chooseControl("选项一", "选项二", "cancel2")
                .set("prompt", "突击：请选择一项")
                .set("choiceList", [
                    "翻面，视为使用一张【漫长一役】",
                    "弃置一张牌，视为使用一张【紧急修理】",
                ])
                .set("ai", function () {
                    return lib.skill.tuji.aiChoice(_status.event.player);
                });
            "step 1"
            if (result.control == "选项一") {
                player.turnOver();
                player.chooseUseTarget({ name: "manchangyiyi9", isCard: true }, true);
            } else if (result.control == "选项二") {
                event.isOption2 = true;
                player.chooseToDiscard("he", true, "突击：弃置一张牌").set("ai", function (card) {
                    return 10 - lib.skill.tuji.aiDiscardCost(card, _status.event.player);
                });
            }
            "step 2"
            if (event.isOption2 && result && result.bool) {
                player.chooseUseTarget({ name: "jingjixiuli9", isCard: true }, true);
            }
        },
        ai: {
            threaten: 1.5,
        },
        "_priority": 0,
    },

    //========== 祥凤&瑞凤 ==========
    //直卫1级 - 锁定技，出牌阶段内使用的第二张牌指定目标后，弃置所有目标角色各一张牌
    zhiwei: {
        mod: {
            aiOrder: function (player, card, num) {
                if (player != _status.currentPhase || player.getHistory('useCard').length > 1 || !game.hasPlayer(function (current) {
                    return current != player && (get.realAttitude || get.attitude)(current, player) < 0 && current.hasSkill('ciwei') && current.countCards('he') > 0;
                })) return;
                if (['basic', 'trick'].includes(get.type(card))) return num + 10;

                return num;
            },
        },
        audio: false,
        locked: true,
        forced: true,
        trigger: { player: "useCardToPlayered" },
        filter: function (event, player) {
            if (!event.target || !event.target.countDiscardableCards(player, "he")) return false;
            var history = player.getHistory("useCard", function (evt) {
                return evt.isPhaseUsing();
            });
            if (history.length < 2) return false;
            return history[1] == event.getParent();
        },
        logTarget: "target",
        content: function () {
            "step 0"
            player.addTempSkill("zhiwei_active", "phaseEnd");
            player.discardPlayerCard(trigger.target, "he", true);
        },
        ai: {
            threaten: 1.5,

        },
        "_priority": 0,
    },
    //直卫 已发动标记（供剑气觉醒判定用）
    zhiwei_active: {
        charlotte: true,
    },
    //直卫2级 - 出牌阶段限一次，使用牌指定目标后，可弃置其中一些目标各一张牌
    zhiwei2: {
        audio: false,
        trigger: { player: "useCardToPlayered" },
        filter: function (event, player) {
            if (!player.isPhaseUsing() || player.hasSkill("zhiwei2_used")) return false;
            //只在第一个目标时触发，避免多次弹窗
            if (event.targets.indexOf(event.target) != 0) return false;
            return event.targets.some(function (t) {
                return t.countDiscardableCards(player, "he") > 0;
            });
        },
        check: function (event, player) {
            return event.targets.some(function (t) {
                return get.attitude(player, t) <= 0 && t.countDiscardableCards(player, "he") > 0;
            });
        },
        content: function () {
            "step 0"
            player.addTempSkill("zhiwei2_used", "phaseUseAfter");
            var targets = trigger.targets.filter(function (t) {
                return t.countDiscardableCards(player, "he") > 0;
            });
            if (targets.length == 0) {
                event.finish();
                return;
            }
            player.chooseTarget(
                "直卫：选择要弃置牌的目标角色",
                [1, targets.length],
                function (card, player, target) {
                    return _status.event.zhiweiTargets.includes(target);
                }
            ).set("zhiweiTargets", targets).set("ai", function (target) {
                return -get.attitude(_status.event.player, target);
            });
            "step 1"
            if (!result.bool || !result.targets || result.targets.length == 0) {
                event.finish();
                return;
            }
            event.discardTargets = result.targets.slice();
            event.discardIndex = 0;
            "step 2"
            if (event.discardIndex >= event.discardTargets.length) {
                event.finish();
                return;
            }
            var target = event.discardTargets[event.discardIndex];
            if (target.countDiscardableCards(player, "he") > 0) {
                player.line(target, "green");
                player.discardPlayerCard(target, "he", true);
            }
            event.discardIndex++;
            if (event.discardIndex < event.discardTargets.length) {
                event.goto(2);
            }
        },
        ai: { threaten: 1.8 },
        "_priority": 0,
    },
    //直卫2级 已使用标记
    zhiwei2_used: {
        charlotte: true,
    },
    //剑气 - 觉醒技，回合结束时若发动过直卫且手牌唯一最低，升级直卫
    jianqi: {
        audio: false,
        trigger: { player: "phaseJieshuBegin" },
        forced: true,
        unique: true,
        skillAnimation: true,
        animationColor: "water",
        derivation: ["zhiwei2"],
        filter: function (event, player) {
            if (player.storage.jianqi_done) return false;
            if (!player.hasSkill("zhiwei_active")) return false;
            //手牌数为全场唯一最低
            var handCount = player.countCards("h");
            return !game.hasPlayer(function (current) {
                return current != player && current.countCards("h") <= handCount;
            });
        },
        content: function () {
            "step 0"
            player.storage.jianqi_done = true;
            player.awakenSkill("jianqi");
            game.log(player, "觉醒了技能", "#g【剑气】");
            player.changeSkills(["zhiwei2"], ["zhiwei"]);
        },
        ai: { threaten: 1.2 },
        "_priority": 0,
    },
    //===================================
    //     SP圣乔治 技能
    //===================================
    //战线齐射 - 使用杀指定目标后判定，♠伤害+1闪+1，♣防具和非锁定技失效
    zhanxianqishe: {
        audio: false,
        trigger: {
            player: "useCardToPlayered",
        },
        filter: function (event, player) {
            return event.card && event.card.name == "sha";
        },
        logTarget: "target",
        check: function (event, player) {
            return get.attitude(player, event.target) <= 0;
        },
        content: function () {
            "step 0"
            player.judge(function (card) {
                return 1;
            });
            "step 1"
            var suit = get.suit(result.card);
            //计算①②有效花色（受巨炮火力扩展）
            //①基础花色：♠；扩展顺序：♥♦♣
            //②基础花色：♣；扩展顺序：♦♥♠
            var suits1 = ["spade"];
            var suits2 = ["club"];
            if (player.hasSkill("sp_jupaohuoli")) {
                var expand1 = ["heart", "diamond", "club"];
                var expand2 = ["diamond", "heart", "spade"];
                //战巡和战列在本游戏中均为zhanliebb
                var bbCount = game.countPlayer(function (current) {
                    return current.hasSkill("zhanliebb");
                });
                for (var i = 0; i < bbCount && i < expand1.length; i++) {
                    if (!suits1.includes(expand1[i])) suits1.push(expand1[i]);
                }
                for (var i = 0; i < bbCount && i < expand2.length; i++) {
                    if (!suits2.includes(expand2[i])) suits2.push(expand2[i]);
                }
            }
            var eff1 = suits1.includes(suit);
            var eff2 = suits2.includes(suit);
            if (!eff1 && !eff2) {
                event.finish();
                return;
            }
            if (eff1) {
                //①伤害基数+1，抵消所需闪+1
                //存 cardid 而非 card 引用，避免在 storage 中持有 card
                if (!player.storage.zhanxianqishe_cards) player.storage.zhanxianqishe_cards = [];
                player.storage.zhanxianqishe_cards.push(trigger.card.cardid);
                player.addTempSkill("zhanxianqishe_dmg");
                var id = trigger.target.playerid;
                var map = trigger.getParent().customArgs;
                if (!map[id]) map[id] = {};
                if (typeof map[id].shanRequired == "number") {
                    map[id].shanRequired++;
                } else {
                    map[id].shanRequired = 2;
                }
                game.log(player, "的【战线齐射】触发①效果");
            }
            if (eff2) {
                //②防具和非锁定技失效直到回合结束
                trigger.target.addTempSkill("zhanxianqishe_seal", "phaseEnd");
                game.log(player, "的【战线齐射】触发②效果，", trigger.target, "的防具和非锁定技失效");
            }
        },
        ai: {
            threaten: 1.5,
        },
        "_priority": 0,
    },
    //战线齐射 子技能 - ①伤害基数+1
    zhanxianqishe_dmg: {
        trigger: { source: "damageBegin4" },
        forced: true,
        silent: true,
        popup: false,
        charlotte: true,
        filter: function (event, player) {
            return event.card && player.storage.zhanxianqishe_cards &&
                player.storage.zhanxianqishe_cards.includes(event.card.cardid) && event.notLink();
        },
        content: function () {
            trigger.num++;
            player.storage.zhanxianqishe_cards.remove(trigger.card.cardid);
            if (!player.storage.zhanxianqishe_cards.length) {
                delete player.storage.zhanxianqishe_cards;
                player.removeSkill("zhanxianqishe_dmg");
            }
        },
        onremove: function (player) {
            delete player.storage.zhanxianqishe_cards;
        },
        sub: true,
        "_priority": 0,
    },
    //战线齐射 子技能 - ②防具和非锁定技失效（加给目标角色的临时技能）
    zhanxianqishe_seal: {
        charlotte: true,
        ai: { unequip2: true },
        init: function (player, skill) {
            player.addSkillBlocker(skill);
        },
        onremove: function (player, skill) {
            player.removeSkillBlocker(skill);
        },
        skillBlocker: function (skill, player) {
            return !lib.skill[skill].charlotte && !get.is.locked(skill, player);
        },
        mark: true,
        marktext: "齐",
        intro: { content: "防具和非锁定技失效" },
        sub: true,
        "_priority": 0,
    },
    //巨炮火力 - 锁定技，被动扩展战线齐射的判定花色范围
    sp_jupaohuoli: {
        audio: false,
        locked: true,
        //被动技能，实际效果在战线齐射的content中计算
        "_priority": 0,
    },
    //========== SP基阿特 ==========
    //捣蛋 - 锁定技，你使用闪响应杀后，杀的使用者本回合不能再使用基本牌
    daodan: {
        audio: false,
        locked: true,
        forced: true,
        trigger: { player: ["useCard", "respond"] },
        filter: function (event, player) {
            return event.card && event.card.name == "shan" &&
                Array.isArray(event.respondTo) &&
                event.respondTo[0] && event.respondTo[0].isIn() &&
                event.respondTo[1] && event.respondTo[1].name == "sha";
        },
        logTarget: function (event, player) {
            return event.respondTo[0];
        },
        content: function () {
            var shaUser = trigger.respondTo[0];
            shaUser.addTempSkill("daodan_ban");
            game.log(shaUser, "本回合不能再使用基本牌");
        },
        subSkill: {
            //禁止使用基本牌的临时技能
            ban: {
                charlotte: true,
                mark: true,
                marktext: "捣",
                intro: {
                    content: "本回合不能使用基本牌",
                },
                mod: {
                    cardEnabled: function (card) {
                        if (get.type(card) == "basic") return false;
                    },
                    cardSavable: function (card) {
                        if (get.type(card) == "basic") return false;
                    },
                },
                sub: true,
            },
        },
        ai: {
            effect: {
                target: function (card, player, target) {
                    if (card.name == "sha" && target.countCards("h", "shan") > 0) return [1, -1];
                },
            },
        },
        "_priority": 0,
    },
    //架束 - 结束阶段，若本回合没有使用杀，令一名角色摸两张牌，其须对你选择的另一名角色使用杀，否则翻面
    jiashu: {
        audio: false,
        trigger: { player: "phaseJieshuBegin" },
        filter: function (event, player) {
            //本回合没有使用过杀
            return !player.getHistory("useCard", function (evt) {
                return evt.card && evt.card.name == "sha";
            }).length && game.hasPlayer(function (current) {
                return current != player;
            });
        },
        direct: true,
        content: function () {
            "step 0"
            //选择一名其他角色
            player.chooseTarget(get.prompt("jiashu"), "令一名其他角色摸两张牌，然后其须对其攻击范围内你选择的另一名角色使用一张【杀】，否则其翻面", function (card, player, target) {
                return target != player;
            }).set("ai", function (target) {
                var player = _status.event.player;
                var att = get.attitude(player, target);
                if (att < 0) {
                    //敌方：检查其攻击范围内有没有不愿意杀的目标，优先让敌人翻面
                    var hasGoodShaTarget = game.hasPlayer(function (t) {
                        return t != target && target.inRange(t) && get.attitude(target, t) < 0;
                    });
                    if (!hasGoodShaTarget) return 4; //敌方无好的杀目标，大概率翻面
                    return 1.5; //敌方有敌人可杀，效果一般
                }
                if (att > 0) {
                    //友方：检查其攻击范围内有没有敌人可杀
                    var hasEnemyTarget = game.hasPlayer(function (t) {
                        return t != target && target.inRange(t) && get.attitude(player, t) < 0;
                    });
                    if (hasEnemyTarget) return 3; //友方摸牌+杀敌
                    return 0; //友方攻击范围内没有敌人，不选
                }
                return 0;
            });
            "step 1"
            if (!result.bool || !result.targets || !result.targets.length) {
                event.finish();
                return;
            }
            var target = result.targets[0];
            event.target1 = target;
            player.logSkill("jiashu", target);
            target.draw(2);
            "step 2"
            //选择target1攻击范围内的另一名角色作为杀的目标
            var target1 = event.target1;
            if (!target1.isIn()) {
                event.finish();
                return;
            }
            if (!game.hasPlayer(function (current) {
                return current != target1 && target1.inRange(current);
            })) {
                //攻击范围内没有可选目标，跳过
                event.finish();
                return;
            }
            player.chooseTarget("架束：选择" + get.translation(target1) + "攻击范围内的一名角色作为【杀】的目标", true, function (card, player, target) {
                var target1 = _status.event.target1;
                return target != target1 && target1.inRange(target);
            }).set("target1", target1).set("ai", function (target) {
                var player = _status.event.player;
                var target1 = _status.event.target1;
                var att = get.attitude(player, target);
                //优先选敌方作为被杀目标
                if (att < 0) return 5 - att;
                //如果target1是敌方，选target1的友方让其不愿意杀从而翻面
                var att1 = get.attitude(player, target1);
                if (att1 < 0) {
                    var att12 = get.attitude(target1, target);
                    if (att12 > 0) return 4 + att12;
                }
                return 1;
            });
            "step 3"
            if (!result.bool || !result.targets || !result.targets.length) {
                event.finish();
                return;
            }
            var target1 = event.target1;
            var target2 = result.targets[0];
            event.target2 = target2;
            player.line2([target1, target2], "green");
            //target1须对target2使用杀，否则翻面
            target1.chooseToUse("架束：对" + get.translation(target2) + "使用一张【杀】，否则翻面", { name: "sha" }, target2, -1);
            "step 4"
            if (!result.bool) {
                event.target1.turnOver();
            }
        },
        ai: {
            threaten: 1.3,
        },
        "_priority": 0,
    },

    //武装输送 - 锁定技，成为其他角色目标时判定，字母牌则受到伤害+1
    wuzhuangshusong: {
        audio: false,
        trigger: { target: "useCardToTargeted" },
        forced: true,
        filter: function (event, player) {
            return event.player != player;
        },
        content: function () {
            "step 0"
            trigger.player.judge(function (card) {
                var n = get.number(card);
                //字母牌：A=1, J=11, Q=12, K=13
                return (n == 1 || n >= 11) ? -1 : 0;
            });
            "step 1"
            if (result.judge < 0) {
                //存 cardid 而非 card 引用
                if (!player.storage.wuzhuangshusong_boost) {
                    player.storage.wuzhuangshusong_boost = [];
                }
                player.storage.wuzhuangshusong_boost.push(trigger.card.cardid);
            }
        },
        group: ["wuzhuangshusong_boost"],
        subSkill: {
            //伤害增加子技能
            boost: {
                audio: false,
                trigger: { player: "damageBegin3" },
                forced: true,
                filter: function (event, player) {
                    var list = player.storage.wuzhuangshusong_boost;
                    return list && list.length > 0 && event.card && list.indexOf(event.card.cardid) >= 0;
                },
                content: function () {
                    trigger.num++;
                    var list = player.storage.wuzhuangshusong_boost;
                    var idx = list.indexOf(trigger.card.cardid);
                    if (idx >= 0) list.splice(idx, 1);
                    game.log(player, "因【武装输送】受到的伤害+1");
                },
                sub: true,
            },
        },
        ai: { threaten: 0.8 },
        "_priority": 0,
    },
    //幸运岗哨 - 限定技，受到伤害时若体力值<体力上限，手牌调整至上限并免疫伤害
    xingyungangshao: {
        audio: false,
        trigger: { player: "damageBefore" },
        limited: true,
        skillAnimation: true,
        animationColor: "water",
        filter: function (event, player) {
            return player.hp < player.maxHp;
        },
        content: function () {
            "step 0"
            player.awakenSkill("xingyungangshao");
            player.storage.xingyungangshao = true;
            //将手牌数调整为手牌上限
            var handLimit = player.getHandcardLimit();
            var currentHand = player.countCards("h");
            if (currentHand < handLimit) {
                player.draw(handLimit - currentHand);
            } else if (currentHand > handLimit) {
                player.chooseToDiscard("h", currentHand - handLimit, true);
            }
            "step 1"
            //免疫此伤害
            trigger.cancel();
        },
        ai: {
            effect: {
                target: function (card, player, target) {
                    if (!target.storage.xingyungangshao && target.hp < target.maxHp && get.tag(card, "damage")) {
                        return "zerotarget";
                    }
                },
            },
        },
        "_priority": 0,
    },
    //塔萨法隆格的幽灵 - 每局限三次，回合结束时选X名角色封印至下回合开始
    tasafalongge: {
        audio: false,
        nobracket: true,
        limited: true,
        skillAnimation: true,
        animationColor: "wood",
        trigger: { player: "phaseEnd" },
        init(player) {
            player.storage.tasafalongge = false;
        },
        filter: function (event, player) {
            if (player.storage.tasafalongge == true) return false;
            var discardedCount = 0;
            player.getHistory("lose", function (evt) {
                if (evt.type == "discard" && evt.hs && evt.hs.length > 0) {
                    discardedCount += evt.hs.length;
                }
            });
            return discardedCount > 0;
        },
        direct: true,
        content: function () {
            "step 0"

            var discardedCount = 0;
            player.getHistory("lose", function (evt) {
                if (evt.type == "discard" && evt.hs && evt.hs.length > 0) {
                    discardedCount += evt.hs.length;
                }
            });
            event.discardedCount = discardedCount;
            player.chooseTarget(
                get.prompt("tasafalongge"),
                "选择至多" + discardedCount + "名其他角色，令其无法使用或打出牌直到你的下回合开始",
                function (card, player, target) {
                    return target != player;
                }
            ).set("selectTarget", [1, discardedCount]).set("ai", function (target) {
                var player = get.player();
                return -get.attitude(player, target);
            });
            "step 1"
            if (result.bool && result.targets && result.targets.length > 0) {
                player.logSkill("tasafalongge", result.targets);
                player.storage.tasafalongge = true;
                player.awakenSkill("tasafalongge");
                player.markSkill("tasafalongge");
                //记录被封印的目标（存 playerid 避免在 storage 中持有 player 引用）
                player.storage.tasafalongge_sealed = result.targets.map(function (t) { return t.playerid; });
                for (var i = 0; i < result.targets.length; i++) {
                    result.targets[i].addSkill("tasafalongge_seal");
                }
            }
        },
        onremove: function (player) {
            //角色死亡时解除封印
            var ids = player.storage.tasafalongge_sealed || [];
            for (var i = 0; i < ids.length; i++) {
                var t = game.findPlayer2(function (cur) { return cur.playerid == ids[i]; }, true);
                if (t && t.isIn()) t.removeSkill("tasafalongge_seal");
            }
            delete player.storage.tasafalongge_sealed;
        },
        group: ["tasafalongge_unseal"],
        subSkill: {
            //下回合开始时解除封印
            unseal: {
                trigger: { player: "phaseBegin" },
                forced: true,
                silent: true,
                charlotte: true,
                filter: function (event, player) {
                    var sealed = player.storage.tasafalongge_sealed;
                    return sealed && sealed.length > 0;
                },
                content: function () {
                    var ids = player.storage.tasafalongge_sealed || [];
                    for (var i = 0; i < ids.length; i++) {
                        var t = game.findPlayer2(function (cur) { return cur.playerid == ids[i]; }, true);
                        if (t && t.isIn()) t.removeSkill("tasafalongge_seal");
                    }
                    delete player.storage.tasafalongge_sealed;
                    player.awakenSkill("tasafalongge");
                },
                sub: true,
            },
            //封印效果 - 无法使用或打出牌
            seal: {
                charlotte: true,
                mark: true,
                marktext: "封",
                intro: {
                    content: "无法使用或打出牌",
                },
                mod: {
                    cardEnabled: function (card, player) {
                        return false;
                    },
                    cardSavable: function (card, player) {
                        return false;
                    },
                    cardRespondable: function (card, player) {
                        return false;
                    },
                },
                sub: true,
            },
        },
        ai: { threaten: 2.3 },
        "_priority": 0,
    },

    //烟雾掩护
    yanwuyanhu: {
        audio: false,
        nobracket: true,
        trigger: { global: 'loseAfter' },
        direct: true,
        filter(event, player) {
            return event.player !== player && event.type !== 'use' && !event.yanwuyanhu_yan && !event.getParent(parent => parent.yanwuyanhu_yan, true) && event.cards?.some(card => get.position(card, true) === 'd');
        },
        async content(event, trigger, player) {
            const cards = trigger.cards.filter(card => get.position(card, true) === 'd');
            const result = await player.chooseButton(['烟雾掩护：将一张牌置于牌堆顶或角色武将牌上', cards]).set('ai', () => get.attitude(player, trigger.player) > 0 ? 1 : 0).forResult();
            if (!result.bool || !result.links?.length) return;
            const card = result.links[0], target = trigger.player;
            if (get.position(card, true) !== 'd') return;
            let destination = '牌堆顶';
            if (target.getExpansions('yanwuyanhu_yan').length < target.maxHp * 2) {
                const choice = await player.chooseControl('牌堆顶', '角色武将牌上').set('ai', () => '角色武将牌上').forResult();
                destination = choice.control;
            }
            if (destination === '角色武将牌上') {
                const expand = target.addToExpansion(card, 'gain2');
                expand.gaintag.add('yanwuyanhu_yan');
                await expand;
                target.addSkill('yanwuyanhu_yan');
            } else {
                card.fix();
                ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
                game.updateRoundNumber();
            }
            player.logSkill('yanwuyanhu', target);
        },
        subSkill: {
            yan: {
                audio: false,
                trigger: { player: 'damageBegin3' },
                direct: true,
                filter(event, player) {
                    return event.card && player.getExpansions('yanwuyanhu_yan').some(card => get.suit(card) === get.suit(event.card));
                },
                async content(event, trigger, player) {
                    const cards = player.getExpansions('yanwuyanhu_yan').filter(card => get.suit(card) === get.suit(trigger.card));
                    const result = await player.chooseButton(['烟雾掩护：弃置一张同花色的烟防止此伤害', cards]).set('ai', () => 10).forResult();
                    if (!result.bool || !result.links?.length || !player.getExpansions('yanwuyanhu_yan').includes(result.links[0])) return;
                    const discard = player.loseToDiscardpile(result.links[0]);
                    discard.yanwuyanhu_yan = true;
                    await discard;
                    trigger.cancel();
                    if (!player.getExpansions('yanwuyanhu_yan').length) player.removeSkill('yanwuyanhu_yan');
                },
                mark: true,
                marktext: '烟',
                intro: { content: 'expansion', markcount: 'expansion' },
                onremove(player) {
                    const cards = player.getExpansions('yanwuyanhu_yan');
                    if (cards.length) player.loseToDiscardpile(cards).set('yanwuyanhu_yan', true);
                },
            },
        },
    },
    //投石机
    toushiji: {
        audio: false,
        mod: {
            cardEnabled: function (card, player) {
                if (card.name == "sha") return;
                var lostHp = player.maxHp - player.hp;
                if (lostHp <= 0) return;
                var count = player.getHistory('useCard', evt => {
                    return get.name(evt.card) == 'sha' && evt.addCount !== false;
                }).length || 0;
                if (count < lostHp) {
                    if (get.type(card) != "basic") return false;
                }
                return;
            },
            cardUsable(card, player, num) {
                var lostHp = player.maxHp - player.hp;
                if (lostHp <= 0) return;
                var count = player.getHistory('useCard', evt => {
                    return get.name(evt.card) == 'sha' && evt.addCount !== false;
                }).length || 0;
                if (count < lostHp) {
                    if (get.type(card) == "basic" && (get.nature(card) == "fire" || get.nature(card) == "thunder")) return Infinity;
                }
                return;
            },
        },
        enable: "chooseToUse",
        filterCard: function (card) {
            return get.type(card) != "basic";
        },
        position: "h",
        viewAs: function (card) {
            return { name: "sha", nature: get.color(card) == "red" ? "fire" : "thunder", };
        },
        filter: function (event, player) {
            var lostHp = player.maxHp - player.hp;
            if (lostHp <= 0) return false;
            var count = player.getHistory('useCard', evt => {
                return evt.card.name == 'sha' && evt.addCount != false;
            }).length || 0;
            if (count < lostHp) {
                return player.countCards("h", function (card) {
                    return get.type(card) != "basic";
                }) > 0;
            } else {
                return false;
            }
        },
        viewAsFilter: function (player) {
            var lostHp = player.maxHp - player.hp;
            if (lostHp <= 0) return false;
            var count = player.getHistory('useCard', evt => {
                return get.name(evt.card) == 'sha' && evt.addCount !== false;
            }).length || 0;
            if (count < lostHp) {
                return player.countCards("h", function (card) {
                    return get.type(card) != "basic";
                }) > 0;
            } else {
                return false;
            }
        },
        prompt: "将一张非基本牌当属性杀使用",
        check: function (card) {
            return 8 - get.value(card);
        },
        ai: {
            fireAttack: true,
            thunderAttack: true,
            threaten: 1.05,
            // 评分：viewAs 为属性杀，需存在可用且有正收益的目标才有价值（否则 get.result 为 {}，永不被选）。
            order: function (card, player) {
                return get.order({ name: "sha", nature: "fire" }, player) || 3;
            },
            result: {
                player: function (player) {
                    return game.hasPlayer(function (target) {
                        return target != player && player.canUse({ name: "sha" }, target) &&
                            get.effect(target, { name: "sha" }, player, player) > 0;
                    }) ? 1 : 0;
                },
            },
        },
    },
    //近援
    jianyuan: {
        audio: false,
        mod: {
            cardname: function (card, player) {
                if (lib.card[card.name].subtype == "equip1") {
                    var range = card.distance;
                    if (!["zhuge", "sushepao", "sushepao9"].includes(card.name)) {
                        return "zhiyuangongji9";
                    }
                }
                if (lib.card[card.name].subtype == "equip3" || lib.card[card.name].subtype == "equip4") {
                    return "sha";
                }
            },
        },
    },
    //岸轰
    anhong: {
        trigger: { player: "phaseUseBegin" },
        init: function (player) {
            if (typeof player.storage.anhong === 'undefined') player.storage.anhong = false;
        },
        audio: "ext:舰R牌将/audio/skill:true",
        zhuanhuanji: true,
        mark: true,
        marktext: "☯",
        mod: {
            attackRange: function (player, distance) {
                if (player.storage.anhong == false) {
                    return 3;
                }
                return distance;
            },
        },
        intro: {
            content: function (storage, player, skill) {
                if (player.storage.anhong) return '出牌阶段开始时，你可以随机获得牌堆中一张装备牌';
                return '出牌阶段开始时，你可以令攻击范围改为3，然后回复一点体力';
            },
        },
        content: function () {
            if (player.storage.anhong) {
                var card = get.cardPile2(function (card) {
                    return get.type(card, "trick") == "equip";
                });
                if (card) { player.gain(card, "gain2", "log"); } else { game.log("牌堆中没有符合要求的装备牌"); }
            } else {
                player.recover();
            }
            player.logSkill('anhong');
            player.changeZhuanhuanji('anhong');
        },
    },
    "jiashuzhidao": {
        audio: 1,
        trigger: {
            global: "phaseUseBegin",
        },
        filter: function (event, player) {
            return event.player != player && event.player.isIn() && player.countCards('he') > 0 && event.player.inRange(player);
        },
        direct: true,
        derivation: ["new_zhixi"],
        checkx: function (event, player) {
            if (get.attitude(player, event.player) >= 0) return false;
            var e2 = player.getEquip(2);
            if (e2) {
                if (e2.name == 'tengjia') return true;
                if (e2.name == 'bagua') return true;
            }
            return event.player.countCards('h') > event.player.hp;
        },
        content: function () {
            "step 0"
            var check = lib.skill.jiashuzhidao.checkx(trigger, player);
            player.chooseToDiscard(get.prompt2('jiashuzhidao', trigger.player), 'he').set('ai', function (card) {
                if (_status.event.check) return 6 - get.value(card);
                return 0;
            }).set('check', check).set('logSkill', ['jiashuzhidao', trigger.player]);
            "step 1"
            if (result.bool) {
                var target = trigger.player;
                var card = result.cards[0];
                player.line(target, 'green');
                target.addTempSkill('new_zhixi', 'phaseUseAfter');
                // 标记跟随临时止息技能，到期移除 new_zhixi 时一并清理。
                target.markSkillCharacter('new_zhixi', player, '止息', '锁定技，出牌阶段，你至多可使用X张牌，你使用了锦囊牌后不能再使用牌（X为你的体力值）。');
            }
        },
        ai: {
            expose: 0.2,
        },
    },
};

export { others };
