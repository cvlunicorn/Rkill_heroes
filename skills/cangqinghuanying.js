import { lib, game, ui, get, ai, _status } from '../../../noname.js';
const cangqinghuanying = {
    mist_zuiqiangquzhujian: {
        audio: 'ext:舰R牌将/audio/skill:true',
        nobracket: true,
        locked: true,
        trigger: { player: 'judge' },
        direct: true,
        filter(event, player) {
            return event.getParent().name === 'dajiaoduguibi' && !player.hasSkill('mist_zuiqiangquzhujian_used');
        },
        async content(event, trigger, player) {
            const result = await player.chooseBool('最强驱逐舰：是否翻开牌堆顶的一张牌替换规避判定牌？')
                .set('choice', trigger.judge(player.judging[0]) <= 0).forResult();
            if (!result.bool) return;
            player.logSkill('mist_zuiqiangquzhujian');
            player.addTempSkill('mist_zuiqiangquzhujian_used', { global: 'phaseAfter' });
            const card = get.cards()[0];
            await game.cardsGotoOrdering(card).set('relatedEvent', trigger);
            const old = player.judging[0];
            if (old.clone) {
                old.clone.classList.remove('thrownhighlight');
                game.broadcast(function (card) { if (card.clone) card.clone.classList.remove('thrownhighlight'); }, old);
                game.addVideo('deletenode', player, get.cardsInfo([old.clone]));
            }
            await game.cardsDiscard(old);
            player.judging[0] = card;
            player.$throw(card);
            game.log(player, '将规避判定牌改为', card);
        },
        subSkill: { used: { charlotte: true } },
    },
    mist_wanduoshanying: {
        audio: 'ext:舰R牌将/audio/skill:true',
        nobracket: true,
        // judgeAfter 晚于其他改判技能，取最终判定结果；规避随后按同一结果打出闪。
        trigger: { player: 'judgeAfter' },
        direct: true,
        eligible(target) {
            if (target.hasSkill('quzhudd')) return true;
            if (target.group === 'IJN' && (target.hasSkill('hangmucv') || target.hasSkill('qingmu'))) return true;
            return target.hasSkill('cangqinghuanying1') || [target.name, target.name1, target.name2]
                .some(name => lib.character[name]?.[4]?.includes('fleet1'));
        },
        filter(event) {
            return event.getParent().name === 'dajiaoduguibi' && event.result?.judge > 0 &&
                game.hasPlayer(target => lib.skill.mist_wanduoshanying.eligible(target));
        },
        async content(event, trigger, player) {
            const result = await player.chooseTarget('萬朶山樱：令一名驱逐舰、日系航母或第一舰队成员获得一枚“樱”',
                (card, player, target) => lib.skill.mist_wanduoshanying.eligible(target))
                .set('ai', target => get.attitude(_status.event.player, target)).forResult();
            if (!result.bool) return;
            const target = result.targets[0];
            player.logSkill('mist_wanduoshanying', target);
            target.addSkill('mist_ying');
            target.addMark('mist_ying', 1);
        },
    },
    mist_ying: {
        charlotte: true,
        marktext: '樱',
        intro: { content: 'mark' },
        onremove: true,
        trigger: { player: ['useCard1', 'respond'] },
        // 晚于“烈火的瞬间”等固有属性，持有者仍能选择消耗樱改成雷杀。
        priority: -5,
        filter(event, player) { return event.card?.name === 'sha' && player.countMark('mist_ying') > 0; },
        prompt: '是否弃置一枚“樱”，将此【杀】改为雷【杀】？',
        check(event, player) {
            if (event.name === 'respond' || game.hasNature(event.card, 'thunder')) return false;
            const thunder = get.autoViewAs({ name: 'sha', nature: 'thunder' });
            return (event.targets || []).reduce((n, target) => n + get.effect(target, thunder, player, player) -
                get.effect(target, event.card, player, player), 0) > 0;
        },
        async content(event, trigger, player) {
            player.removeMark('mist_ying', 1);
            // respond 可直接持有实体牌，先构造事件牌，避免回收后属性永久残留。
            if (get.itemtype(trigger.card) === 'card') trigger.card = new lib.element.VCard(trigger.card, trigger.cards);
            game.setNature(trigger.card, 'thunder');
            game.log(player, '将', trigger.card, '改为雷属性');
        },
    },
    mist_jiaohui: {
        nobracket: true,
        forced: true,
        trigger: { source: 'dieAfter' },
        shipTypes: ['hangmucv', 'qiantingss', 'fangqu', 'daoqu', 'daoxun', 'zhongpao', 'qingmu', 'buji', 'yaosai', 'hangxun', 'leixun', 'zhanliebb', 'qingxuncl', 'zhongxunca', 'quzhudd'],
        getTypes(target) {
            // 死亡清理已移除技能，优先使用武将登记的舰种；双将沿用主将舰种口径。
            const info = lib.character[target.name1 || target.name];
            const registered = info?.[3] || [];
            const types = lib.skill.mist_jiaohui.shipTypes;
            return types.filter(type => registered.includes(type) || target.hasSkill(type));
        },
        filter(event) { return lib.skill.mist_jiaohui.getTypes(event.player).length > 0; },
        async content(event, trigger, player) {
            const counts = player.storage.mist_jiaohui || {};
            for (const type of lib.skill.mist_jiaohui.getTypes(trigger.player)) counts[type] = (counts[type] || 0) + 1;
            player.storage.mist_jiaohui = counts;
            player.syncStorage('mist_jiaohui');
            player.markSkill('mist_jiaohui');
        },
        marktext: '诲',
        onremove: true,
        intro: {
            content(storage) {
                return Object.entries(storage || {}).map(([type, count]) => '对' + get.translation(type) + '造成的伤害+' + count).join('<br>');
            },
        },
        group: 'mist_jiaohui_damage',
        subSkill: {
            damage: {
                forced: true,
                trigger: { source: 'damageBegin1' },
                filter(event, player) {
                    return lib.skill.mist_jiaohui.getTypes(event.player).some(type => player.storage.mist_jiaohui?.[type] > 0);
                },
                async content(event, trigger, player) {
                    trigger.num += Math.max(...lib.skill.mist_jiaohui.getTypes(trigger.player).map(type => player.storage.mist_jiaohui?.[type] || 0));
                },
            },
        },
    },
    mist_liehuodeshunjian: {
        nobracket: true,
        forced: true,
        trigger: { player: 'useCard1' },
        priority: 10,
        filter(event) { return event.card?.name === 'sha'; },
        async content(event, trigger) { game.setNature(trigger.card, 'fire'); },
    },
    mist_jianshou: {
        zhuSkill: true,
        enable: 'phaseUse',
        filter(event, player) { return player.hasZhuSkill('mist_jianshou') && !player.isTurnedOver(); },
        selectTarget: [0, 2],
        filterTarget: true,
        multitarget: true,
        multiline: true,
        async content(event, trigger, player) {
            await player.turnOver();
            for (const target of event.targets) {
                if (!target.isIn()) continue;
                target.addSkill('mist_xun');
                target.addMark('mist_xun', 1);
            }
        },
        ai: {
            order: 1,
            result: {
                player(player) { return player.hp <= 2 && player.isDamaged() ? 0 : -1; },
                target(player, target) { return target.isDamaged() && target.countMark('mist_xun') < target.getDamagedHp() ? 2 : 0.2; },
            },
        },
        group: 'mist_jianshou_recover',
        subSkill: {
            recover: {
                forced: true,
                zhuSkill: true,
                trigger: { global: 'recoverAfter' },
                filter(event, player) {
                    return event.getParent().name === 'mist_xun' && event.num > 0 && player.hasZhuSkill('mist_jianshou');
                },
                async content(event, trigger, player) { await player.recover(); },
            },
        },
    },
    mist_waijiao: {
        enable: 'phaseUse',
        position: 'h',
        filterCard: true,
        selectCard: 1,
        filterTarget: true,
        check(card) { return 7 - get.value(card); },
        async content(event) {
            event.target.addSkill('mist_xun');
            event.target.addMark('mist_xun', 1);
        },
        ai: {
            order: 3,
            result: { target(player, target) { return target.isDamaged() && target.countMark('mist_xun') < target.getDamagedHp() ? 2 : 0; } },
        },
    },
    mist_xun: {
        charlotte: true,
        enable: 'phaseUse',
        marktext: '勋',
        intro: { content: '共有#枚“勋”。出牌阶段可弃置一枚，回复1点体力。' },
        onremove: true,
        filter(event, player) { return player.countMark('mist_xun') > 0 && player.isDamaged(); },
        async content(event, trigger, player) {
            player.removeMark('mist_xun', 1);
            await player.recover();
        },
        ai: { order: 2, result: { player: 1 } },
    },
    shuqinzhiyin: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        enable: "phaseUse",
        usable: 1,
        position: "he",
        filterCard: true,
        //可重置候选：已使用的普通限次技能、已发动的觉醒/限定技；排除自身、使命技、隐藏技；
        //同一目标的同一技能整局至多被重置一次（标记存在目标上，多个独角兽也不能互刷）。
        getResettable(target) {
            var skills = target.getStockSkills(true, true);
            game.expandSkills(skills);
            var list = [];
            var reset = target.storage.shuqinzhiyin_reset || {};
            for (var skill of skills) {
                if (!skill || typeof skill !== "string" || skill == "shuqinzhiyin") continue;
                var info = get.info(skill);
                if (!info || typeof info !== "object" || info.dutySkill || info.charlotte) continue;
                if (reset[skill]) continue;
                if (target.awakenedSkills.includes(skill) || (info.limited && target.storage[skill] === true)) {
                    list.add(skill);
                    continue;
                }
                if (typeof info.usable == "number") {
                    var stat = target.getStat("skill");
                    if (stat && stat[skill] >= 1) list.add(skill);
                    else if (target.hasSkill("counttrigger") && target.storage.counttrigger && target.storage.counttrigger[skill] >= 1) list.add(skill);
                }
            }
            return list;
        },
        filterTarget(card, player, target) {
            return target != player && (target.isDamaged() || lib.skill.shuqinzhiyin.getResettable(target).length > 0);
        },
        check(card) {
            return 8 - get.value(card);
        },
        content() {
            "step 0"
            event.list = lib.skill.shuqinzhiyin.getResettable(target);
            if (event.list.length && target.isDamaged()) {
                player.chooseControl('重置技能', '回复体力').set('prompt', '竖琴之音：重置' + get.translation(target) + '的一个技能，或令其回复1点体力；然后你摸一张牌').set('ai', function () {
                    var target = _status.event.getParent().target;
                    return target.hp <= 2 ? '回复体力' : '重置技能';
                });
            } else if (event.list.length) {
                event._result = { control: '重置技能' };
            } else {
                event._result = { control: '回复体力' };
            }
            "step 1"
            if (result.control == '回复体力') {
                target.recover();
                player.draw();
                event.finish();
                return;
            }
            if (event.list.length == 1) {
                event._result = { control: event.list[0] };
            } else {
                var map = {};
                var choices = [];
                for (var s of event.list) {
                    var name = get.translation(s);
                    if (map[name]) name = name + '(' + s + ')';
                    map[name] = s;
                    choices.push(name);
                }
                event.skillMap = map;
                player.chooseControl(choices).set('prompt', '竖琴之音：选择重置' + get.translation(target) + '的一个技能').set('choiceList', choices.map(function (s) {
                    return '重置【' + s + '】';
                }));
            }
            "step 2"
            var skill = event.skillMap ? event.skillMap[result.control] : result.control;
            if (!skill || !event.list.includes(skill)) {
                event.finish();
                return;
            }
            if (target.awakenedSkills.includes(skill)) {
                target.restoreSkill(skill);
            } else if (target.storage[skill] === true) {
                target.storage[skill] = false;
            }
            var stat = target.getStat("skill");
            if (stat && stat[skill]) delete stat[skill];
            if (target.hasSkill("counttrigger") && target.storage.counttrigger && target.storage.counttrigger[skill]) {
                delete target.storage.counttrigger[skill];
            }
            for (var suffix of ["used", "round", "block", "blocker"]) {
                if (target.hasSkill(skill + "_" + suffix)) target.removeSkill(skill + "_" + suffix);
            }
            if (!target.storage.shuqinzhiyin_reset) target.storage.shuqinzhiyin_reset = {};
            target.storage.shuqinzhiyin_reset[skill] = true;
            game.log(target, '的【' + get.translation(skill) + '】被重置了');
            player.draw();
        },
        ai: {
            order: 8,
            result: {
                target(player, target) {
                    if (target.isDamaged() && target.hp <= 2) return 3;
                    return lib.skill.shuqinzhiyin.getResettable(target).length ? 2 : 0.5;
                },
            },
        },
    },
    yixinyiyi: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        enable: ["chooseToRespond", "chooseToUse"],
        usable: function (event, player) {
            if (game.zhu) return game.zhu.getDamagedHp();
            return 0;
        },
        mod: {
            cardUsable: function (card) {
                if (card.storage && card.storage.yixinyiyi) return Infinity;
            },
            /* targetInRange(card, player, target, now) {
                var check2 = game.countPlayer(function (current) {
                    let zhu = false;
                    switch (get.mode()) {
                        case "identity": {
                            zhu = current.isZhu;
                            break;
                        }
                        case "guozhan": {
                            zhu = get.is.jun(current);
                            break;
                        }
                        case "versus": {
                            zhu = current.identity == "zhu";
                            break;
                        }
                        case "doudizhu": {
                            zhu = current == game.zhu;
                            break;
                        }
                    }
                    return zhu && current.getDamagedHp() >= 1;
                });
                if (card.storage && card.storage.yixinyiyi && check2) return true;
            }, */
        },
        filterCard(card) {
            return true;
        },
        position: "h",
        viewAs: {
            name: "sha",
            nature: "thunder",
            storage: {
                yixinyiyi: true,
            },
        },
        viewAsFilter(player) {
            if (!player.countCards('h')) return false;
            var zhunbei_damaged = game.filterPlayer(function (current) {
                let zhu = false;
                switch (get.mode()) {
                    case "identity": {
                        zhu = current.isZhu;
                        break;
                    }
                    case "guozhan": {
                        zhu = get.is.jun(current);
                        break;
                    }
                    case "versus": {
                        zhu = current.identity == "zhu";
                        break;
                    }
                    case "doudizhu": {
                        zhu = current == game.zhu;
                        break;
                    }
                }
                return zhu && current.getDamagedHp();
            });
            var num = player.getHistory("useSkill", function (evt) {
                return evt.skill == "yixinyiyi";
            }).length;
            for (var i = 0; i < zhunbei_damaged.length; i++) {
                if (num < zhunbei_damaged[i].getDamagedHp()) return true;
            }
            return false;
        },
        prompt: "将一张手牌当雷杀使用",
        check(card) {
            var player = get.player();
            var name = get.name(card, player);
            if (player.hp <= 2 && ['tao', 'jiu', 'kuaixiu9', 'zziqi9'].includes(name)) return 0;
            if (['shan', 'huibi9'].includes(name) && player.countCards('h', function (current) {
                return ['shan', 'huibi9'].includes(get.name(current, player));
            }) <= 1) return 0;
            return 6 - get.value(card, player);
        },
        ai: {
            threaten(player, target) {
                let zhu = false;
                switch (get.mode()) {
                    case "identity": {
                        zhu = target.isZhu;
                        break;
                    }
                    case "guozhan": {
                        zhu = get.is.jun(target);
                        break;
                    }
                    case "versus": {
                        zhu = target.identity == "zhu";
                        break;
                    }
                    case "doudizhu": {
                        zhu = target == game.zhu;
                        break;
                    }
                }
                if (zhu) {
                    if (target.maxHp - target.hp < 2) { return 0.5; }
                    return 3;
                }
                return 2;
            },
            yingbian: function (card, player, targets, viewer) {
                if (get.attitude(viewer, player) <= 0) return 0;
                var base = 0, hit = false;
                if (get.cardtag(card, 'yingbian_hit')) {
                    hit = true;
                    if (targets.some(target => {
                        return target.mayHaveShan(viewer, 'use', target.getCards('h', i => {
                            return i.hasGaintag('sha_notshan');
                        })) && get.attitude(viewer, target) < 0 && get.damageEffect(target, player, viewer, get.natureList(card)) > 0;
                    })) base += 5;
                }
                if (get.cardtag(card, 'yingbian_add')) {
                    if (game.hasPlayer(function (current) {
                        return !targets.includes(current) && lib.filter.targetEnabled2(card, player, current) && get.effect(current, card, player, player) > 0;
                    })) base += 5;
                }
                if (get.cardtag(card, 'yingbian_damage')) {
                    if (targets.some(target => {
                        return get.attitude(player, target) < 0 && (hit || !target.mayHaveShan(viewer, 'use', target.getCards('h', i => {
                            return i.hasGaintag('sha_notshan');
                        })) || player.hasSkillTag('directHit_ai', true, {
                            target: target,
                            card: card,
                        }, true)) && !target.hasSkillTag('filterDamage', null, {
                            player: player,
                            card: card,
                            jiu: true,
                        })
                    })) base += 5;
                }
                return base;
            },
            canLink: function (player, target, card) {
                if (!target.isLinked() && !player.hasSkill('wutiesuolian_skill')) return false;
                if (player.hasSkill('jueqing') || player.hasSkill('gangzhi') || target.hasSkill('gangzhi')) return false;
                return true;
            },
            basic: {
                useful: [5, 3, 1],
                value: [5, 3, 1],
            },
            order: function (item, player) {
                if (player.hasSkillTag('presha', true, null, true)) return 10;
                if (typeof item === 'object' && game.hasNature(item, 'linked')) {
                    if (game.hasPlayer(function (current) {
                        return current != player && lib.card.sha.ai.canLink(player, current, item) && player.canUse(item, current, null, true) && get.effect(current, item, player, player) > 0;
                    }) && game.countPlayer(function (current) {
                        return current.isLinked() && get.damageEffect(current, player, player, get.nature(item)) > 0;
                    }) > 1) return 3.1;
                    return 3;
                }
                return 3.05;
            },
            result: {
                target: function (player, target, card, isLink) {
                    let eff = -1.5, odds = 1.35, num = 1;
                    if (isLink) {
                        let cache = _status.event.getTempCache('sha_result', 'eff');
                        if (typeof cache !== 'object' || cache.card !== get.translation(card)) return eff;
                        if (cache.odds < 1.35 && cache.bool) return 1.35 * cache.eff;
                        return cache.odds * cache.eff;
                    }
                    if (player.hasSkill('jiu') || player.hasSkillTag('damageBonus', true, {
                        target: target,
                        card: card
                    })) {
                        if (target.hasSkillTag('filterDamage', null, {
                            player: player,
                            card: card,
                            jiu: true,
                        })) eff = -0.5;
                        else {
                            num = 2;
                            if (get.attitude(player, target) > 0) eff = -7;
                            else eff = -4;
                        }
                    }
                    if (!player.hasSkillTag('directHit_ai', true, {
                        target: target,
                        card: card,
                    }, true)) odds -= 0.7 * target.mayHaveShan(player, 'use', target.getCards('h', i => {
                        return i.hasGaintag('sha_notshan');
                    }), 'odds');
                    _status.event.putTempCache('sha_result', 'eff', {
                        bool: target.hp > num && get.attitude(player, target) > 0,
                        card: get.translation(card),
                        eff: eff,
                        odds: odds
                    });
                    return odds * eff;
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
        //group: ["yixinyiyi_damage"],
        subSkill: {
            damage: {
                trigger: { player: "useCard" },
                filter: function (event, player) {
                    var check3 = game.countPlayer(function (current) {
                        let zhu = false;
                        switch (get.mode()) {
                            case "identity": {
                                zhu = current.isZhu;
                                break;
                            }
                            case "guozhan": {
                                zhu = get.is.jun(current);
                                break;
                            }
                            case "versus": {
                                zhu = current.identity == "zhu";
                                break;
                            }
                            case "doudizhu": {
                                zhu = current == game.zhu;
                                break;
                            }
                        }
                        return zhu && current.getDamagedHp() >= 3;
                    });
                    return get.name(event.card, false) == 'sha' && event.card.storage && event.card.storage.yixinyiyi && check3;
                },
                forced: true,
                silent: true,
                popup: false,
                content: function () {
                    if (!trigger.baseDamage) trigger.baseDamage = 1;
                    trigger.baseDamage += 1;
                    game.log(trigger.card, '的伤害值', '#y+' + 1);
                },
            },
        },
    },
    buxiuzhanshi: {
        nobracket: true,
        audio: "ext:舰R牌将/audio/skill:true",
        usable: 1,
        enable: "phaseUse",
        init: function (player) {
            if (typeof player.storage.buxiuzhanshi === 'undefined') player.storage.buxiuzhanshi = 0;
        },
        filter: function (event, player) {
            return player.countCards("h") > 0;
        },
        filterCard: true,
        filterTarget: function (card, player, target) {
            return player != target && player.canUse("juedou", target, false);
        },
        selectCard: [1, Infinity],
        selectTarget: [1, Infinity],
        position: "h",
        filterOk: function () {
            return ui.selected.cards.length == ui.selected.targets.length;
        },
        check: function (card) {
            var player = get.player();
            if (ui.selected.cards.length >= game.countPlayer(current => {
                return current != player && get.attitude(player, current) <= 0;
            })) return 0;
            if (card.name == "sha" || card.name == "sheji9") {
                return player.countCards("h", function (card) { return card.name == "sha" || card.name == "sheji9"; }) - ui.selected.cards.length;
            }
            return 7 - get.value(card);
        },
        prompt: "弃置任意张手牌并视为对等量角色使用决斗",
        complexSelect: true,
        multitarget: true,
        multiline: true,
        delay: false,
        contentBefore: function () {
            event.getParent()._buxiuzhanshi_targets = targets.slice();
        },
        content: function () {
            "step 0"
            var targets = event.getParent()._buxiuzhanshi_targets;
            var card = {
                name: "juedou",
                isCard: true,
            };
            player.useCard(card, targets, false);
            /* for (var i = 0; i < targets.length; i++) {
                var target = targets[i];
                var card = {
                    name: "juedou",
                    isCard: true,
                };
                if (player.canUse(card, target, false)) {
                    player.useCard(card, target, false);
                }
            }  */
            "step 1"
            var current = event;
            player.getHistory('sourceDamage', function (evt) {
                if (evt.getParent("buxiuzhanshi") === current && evt.player !== player) {
                    player.addMark("buxiuzhanshi", evt.num);
                }
            });
        },
        ai: {
            order: function () {
                return get.order({ name: 'juedou' }) - 0.5;
            },
            wuxie: function (target, card, player, viewer, status) {
                if (player === game.me && get.attitude(viewer, player._trueMe || player) > 0) return 0;
                if (status * get.attitude(viewer, target) * get.effect(target, card, player, target) >= 0) return 0;
            },
            basic: {
                order: 5,
                useful: 1,
                value: 5.5,
            },
            result: {
                target: function (player, target, card) {
                    if (
                        player.hasSkillTag(
                            "directHit_ai",
                            true,
                            {
                                target: target,
                                card: card,
                            },
                            true
                        )
                    )
                        return -2;
                    let td = get.damageEffect(target, player, target);
                    if (td >= 0) return td / get.attitude(target, target);
                    let pd = get.damageEffect(player, target, player),
                        att = get.attitude(player, target);
                    if (att > 0 && get.damageEffect(target, player, player) > pd) return -2;
                    let ts = target.mayHaveSha(player, "respond", null, "count"),
                        ps = player.mayHaveSha(
                            player,
                            "respond",
                            player.getCards("h", (i) => {
                                return (
                                    card === i ||
                                    (card.cards && card.cards.includes(i)) ||
                                    ui.selected.cards.includes(i)
                                );
                            }),
                            "count"
                        );
                    if (ts < 1) return -1.5;
                    if (att > 0) return -2;
                    if (ts - ps < 1) return -2 - ts;
                    if (pd >= 0) return -1;
                    return -ts;
                },
                player: function (player, target, card) {
                    if (player.hasSkillTag('directHit_ai', true, {
                        target: target,
                        card: card,
                    }, true)) {
                        return 0;
                    }
                    if (get.damageEffect(target, player, target) > 0 && get.attitude(player, target) > 0 && get.attitude(target, player) > 0) {
                        return 0;
                    }
                    var hs1 = target.getCards('h', 'sha');
                    var hs2 = player.getCards('h', 'sha');
                    if (hs1.length > hs2.length + 1) {
                        return -2;
                    }
                    var hsx = target.getCards('h');
                    if (hsx.length > 2 && hs2.length == 0 && hsx[0].number < 6) {
                        return -2;
                    }
                    if (hsx.length > 3 && hs2.length == 0) {
                        return -2;
                    }
                    if (hs1.length > hs2.length && (!hs2.length || hs1[0].number > hs2[0].number)) {
                        return -2;
                    }
                    return -0.5;
                },
            },
            tag: {
                respond: 2,
                respondSha: 2,
                damage: 1,
            },
        },
        mark: true,
        intro: {
            name: "不朽战士",
            content: function (storage, player) {
                var str = "下回合摸牌增加" + get.translation(player.getStorage("buxiuzhanshi"));
                return str;
            },
        },
        group: ["buxiuzhanshi_draw"],
        subSkill: {
            draw: {
                trigger: {
                    player: "phaseDrawBegin2",
                },
                frequent: true,
                filter(event, player) {
                    return !event.numFixed && player.countMark("buxiuzhanshi") > 0;
                },
                async content(event, trigger, player) {
                    var drawNum = player.countMark("buxiuzhanshi");
                    trigger.num += drawNum;
                    player.removeMark("buxiuzhanshi", drawNum);
                },
                ai: {
                    threaten: 1.3,
                },
            },
        },
    },
    chuanchengzhiwu: {//【传承之物】：锁定技。每当其他角色回复体力，你摸一张牌
        audio: 2,
        trigger: { global: 'recoverAfter' },//触发器？监听范围全场。触发时机角色已经回复体力后
        forced: true,//锁定技
        filter: function (event, player) {
            return event.player != player; // 排除自己回复体力的情况
        },
        content: function () {
            player.draw(1); //摸一张牌（可以留空，就是1
        },
        ai: {
            threaten: 1.3,  // 队友回复越多，摸牌越多
        },
    },

    miaoyi: {//喵噫！】：每当你使用"闪"抵消一张"杀"，你可以立即对该角色使用一张手牌当"杀"。此效果每轮限一次。
        trigger: {//使用闪触发。时机
            player: ['useCardAfter', 'respondAfter'] //打出，因为只是响应杀。用闪响应杀这个时机触发
        },
        round: 1,//每轮限一次
        filter(event, player) {//过滤器
            // 不依赖固定的 getParent(2)：响应链中可能插入无懈、伤害和转化事件。
            if (!event.card || !['shan', 'huibi9'].includes(event.card.name) || player.countCards('h') <= 0) return false;
            var parent = event;
            var seen = [];
            while (parent && !seen.includes(parent) && seen.length < 12) {
                seen.push(parent);
                if (parent.name && ['sha', 'sheji9'].includes(parent.name) && parent.player && parent.player.isIn()) return true;
                parent = typeof parent.getParent === 'function' ? parent.getParent() : parent.parent;
            }
            return false;
        },

        content() {
            'step 0'//第一步
            var sourceEvent = trigger;
            var seen = [];
            while (sourceEvent && !seen.includes(sourceEvent) && seen.length < 12) {
                seen.push(sourceEvent);
                if (sourceEvent.name && ['sha', 'sheji9'].includes(sourceEvent.name) && sourceEvent.player) break;
                sourceEvent = typeof sourceEvent.getParent === 'function' ? sourceEvent.getParent() : sourceEvent.parent;
            }
            event.source = sourceEvent && sourceEvent.player; // 获取出杀的角色
            player.chooseCard('h', '是否将一张手牌当【射击】对' +//h手牌
                get.translation(event.source) + '使用？')
                .set('ai', function (card) {//关于判断。不打队友，不用7以上价值的牌，优先使用低权重牌
                    var att = get.attitude(player, source);//计算态度
                    if (att > 0)  // 如果是队友，不打
                        return 0;

                    return 7 - get.value(card); // 价值越低权重越高。获取卡牌价值，反转。只要7权重以下的，所以不需要再筛选高权重了

                });
            //第一步是锁定目标。
            'step 1'//第二步应该是执行杀？
            if (result.bool) {//如果点了确认
                player.useCard(
                    { name: 'sheji9' },//视为的卡牌
                    result.cards,//实际消耗的卡牌
                    event.source, //单目标
                    false//不计数
                );//射击
                //没写不能无懈可击所以就是可以无懈可击
                //
            }
        },
    },
};

export { cangqinghuanying };
