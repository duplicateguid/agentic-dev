/* Standalone browser/node model selector with schema-based request validation.
 * A generic rules interpreter: no selection rule (R0-R8) is hard-coded here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WorkshopSelector = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  var PAT_SINGLE = 'single', PAT_REFINE = 'refine_spec', PAT_HUMAN = 'human';
  var PAT_DECOMPOSE = 'decompose', PAT_LOOP = 'review_loop';
  var UNIT_CHILD = 'child_session', UNIT_TASK = 'task_agent';
  var WK_PLAN = 'plan';

  function InvalidInput(message) {
    this.name = 'InvalidInput';
    this.message = message;
  }
  InvalidInput.prototype = Object.create(Error.prototype);
  InvalidInput.prototype.constructor = InvalidInput;

  // ---------- request validation: the JSON Schema subset that data/schema.js uses ----------

  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  var TYPE_CHECKS = {
    string: function (v) { return typeof v === 'string'; },
    boolean: function (v) { return typeof v === 'boolean'; },
    integer: function (v) { return typeof v === 'number' && Number.isInteger(v); },
    object: isObject,
    array: Array.isArray,
    'null': function (v) { return v === null; }
  };

  // Python-style type names (str, int, dict, list, ...), as the documented error messages use.
  function pyType(v) {
    if (v === null || v === undefined) return 'NoneType';
    if (Array.isArray(v)) return 'list';
    if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float';
    return { string: 'str', boolean: 'bool', object: 'dict' }[typeof v] || typeof v;
  }

  // Key-sorted JSON, so the uniqueness check ignores key order.
  function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (isObject(v)) {
      return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
    }
    return JSON.stringify(v);
  }

  function checkType(value, expected, path) {
    var types = Array.isArray(expected) ? expected : [expected];
    if (!types.some(function (t) { return TYPE_CHECKS[t](value); })) {
      throw new InvalidInput(path + ': expected ' + types.join('/') + ', got ' + pyType(value));
    }
  }

  function checkObject(value, schema, path) {
    (schema.required || []).forEach(function (name) {
      if (!Object.prototype.hasOwnProperty.call(value, name)) {
        throw new InvalidInput(path + ": missing required field '" + name + "'");
      }
    });
    var props = schema.properties || {};
    Object.keys(value).forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        validate(value[key], props[key], path + '.' + key);
      } else if (schema.additionalProperties === false) {
        throw new InvalidInput(path + ": unexpected field '" + key + "'; allowed fields: " + Object.keys(props).join(', '));
      }
    });
  }

  function checkArray(value, schema, path) {
    value.forEach(function (item, i) { validate(item, schema.items || {}, path + '[' + i + ']'); });
    if (!schema.uniqueItems) return;
    var seen = {};
    value.forEach(function (v) { seen[canonical(v)] = true; });
    if (Object.keys(seen).length !== value.length) throw new InvalidInput(path + ': items must be unique');
  }

  function checkEnumAndBounds(value, schema, path) {
    if (schema['enum'] && !schema['enum'].some(function (e) { return canonical(e) === canonical(value); })) {
      throw new InvalidInput(path + ': ' + JSON.stringify(value) + ' not in ' + JSON.stringify(schema['enum']));
    }
    if (schema.minimum !== undefined && value < schema.minimum) {
      throw new InvalidInput(path + ': ' + value + ' is below minimum ' + schema.minimum);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      throw new InvalidInput(path + ': ' + value + ' is above maximum ' + schema.maximum);
    }
  }

  function validate(value, schema, path) {
    path = path || '$';
    if (value === undefined) throw new InvalidInput(path + ': expected a JSON value, got undefined');
    if (schema.type !== undefined) checkType(value, schema.type, path);
    checkEnumAndBounds(value, schema, path);
    if (isObject(value)) checkObject(value, schema, path);
    else if (Array.isArray(value)) checkArray(value, schema, path);
  }

  function requestSchema(schema) {
    schema = schema || (typeof window !== 'undefined' ? window.WORKSHOP_SCHEMA : undefined);
    if (!schema || !schema.$defs || !schema.$defs.request) {
      throw new InvalidInput('schema is required (load data/schema.js first)');
    }
    return schema.$defs.request;
  }

  function copy(base, extra) {
    return Object.assign({}, base, extra || {});
  }

  // Truthiness for the values data/rules.js predicates see: empty arrays and objects are false.
  function truthy(v) {
    if (Array.isArray(v)) return v.length > 0;
    if (v && typeof v === 'object') return Object.keys(v).length > 0;
    return !!v;
  }

  function fmt(template, values) {
    return template.replace(/\{(\w+)\}/g, function (m, k) { return String(values[k]); });
  }

  function verifierGte(actual, wanted, rules) {
    var order = rules.verifier_order;
    return order.indexOf(actual) >= order.indexOf(wanted);
  }

  var OPS = {
    eq: function (a, v) { return a === v; },
    in: function (a, v) { return v.indexOf(a) !== -1; },
    not_in: function (a, v) { return v.indexOf(a) === -1; },
    gte: function (a, v) { return a >= v; },
    gt: function (a, v) { return a > v; },
    intersects: function (a, v) { return a.some(function (x) { return v.indexOf(x) !== -1; }); },
    verifier_lt: function (a, v, r) { return !verifierGte(a, v, r); },
    nonempty: function (a) { return truthy(a); },
    empty: function (a) { return !truthy(a); },
    verifier_gte: verifierGte
  };

  function evaluate(pred, desc, rules) {
    if (pred.all) return pred.all.every(function (p) { return evaluate(p, desc, rules); });
    if (pred.any) return pred.any.some(function (p) { return evaluate(p, desc, rules); });
    var wanted = pred.value_ref !== undefined ? rules[pred.value_ref] : pred.value;
    return OPS[pred.op](desc[pred.field], wanted, rules);
  }

  function withDefaults(desc, rules) {
    return copy(rules.defaults, desc);
  }

  function decomposeProfile(rules) {
    return rules.patterns[PAT_DECOMPOSE].coordinator_profile;
  }

  function coreFromRule(rule, desc, rules) {
    var then = rule.then;
    var core = {
      pattern: then.pattern, profile: then.profile === undefined ? null : then.profile,
      review: truthy(then.review), rule: rule.id, why: rule.why,
      review_policy: then.review_policy === undefined ? null : then.review_policy
    };
    if (then.pattern === PAT_DECOMPOSE) core.profile = decomposeProfile(rules);
    if (then.code_pattern && desc.writes_code) {
      core.pattern = then.code_pattern;
      core.profile = null;
    }
    if (rule.echo_inputs) {
      core.why += ' (novelty=' + desc.novelty + ', spec_precision=' + desc.spec_precision +
        ', verifier=' + desc.verifier + ')';
    }
    return core;
  }

  function firstMatch(desc, rules, skip) {
    skip = skip || [];
    for (var i = 0; i < rules.rules.length; i++) {
      var rule = rules.rules[i];
      if (skip.indexOf(rule.id) !== -1 || !evaluate(rule.when, desc, rules)) continue;
      return coreFromRule(rule, desc, rules);
    }
    throw new InvalidInput('no rule matched; data/rules.js needs a catch-all rule');
  }

  function terminal(pattern, rule, why) {
    return { pattern: pattern, profile: null, review: false, rule: rule, why: why, review_policy: null };
  }

  function clampEffort(effort, family, rules) {
    var order = rules.effort_order;
    var fam = rules.families[family];
    var idx = Math.min(Math.max(order.indexOf(effort), order.indexOf(fam.min_effort)),
                       order.indexOf(fam.max_effort));
    return order[idx];
  }

  function offLadder(effort, family, rules) {
    return !!effort && rules.escalation.off_ladder_efforts.indexOf(clampEffort(effort, family, rules)) !== -1;
  }

  function stepUp(profile, attempts, rules) {
    for (var i = 0; i < attempts; i++) {
      profile = rules.ladder[profile].escalates_to;
      if (profile === PAT_HUMAN) return null;
    }
    return profile;
  }

  function escalateSingle(core, effort, desc, rules) {
    var esc = rules.escalation;
    var family = rules.ladder[core.profile].model_family;
    if (desc.attempt >= esc.max_attempt) return terminal(PAT_HUMAN, esc.rule, esc.exhausted_why);
    if (offLadder(effort, family, rules)) return terminal(PAT_HUMAN, esc.rule, esc.off_ladder_why);
    var profile = stepUp(core.profile, desc.attempt, rules);
    if (profile === null) return terminal(PAT_HUMAN, esc.rule, esc.exhausted_why);
    var why = core.why;
    if (core.rule.indexOf(rules.override.rule) === 0 && !core.noted) {
      why += '; ' + fmt(esc.override_note, { profile: core.profile });
    }
    if (core.pattern === PAT_SINGLE && desc.writes_code && profile === esc.code_loop_profile) {
      why += '; ' + fmt(esc.loop_escalation_note, { attempt: desc.attempt });
      return copy(core, { pattern: esc.code_loop_pattern, profile: null, rule: esc.rule, why: why,
                          review: true, review_policy: null });
    }
    why += '; escalated ' + desc.attempt + ' step(s) after failure';
    return copy(core, { profile: profile, rule: esc.rule, why: why });
  }

  // R0 steps up from the attempt-0 result, which already includes U0.
  function escalate(core, effort, desc, rules) {
    var esc = rules.escalation;
    if (desc.prior_failure === esc.ambiguity_failure) {
      return [terminal(PAT_REFINE, esc.rule, esc.ambiguity_why), null];
    }
    if (core.pattern === PAT_LOOP) return [terminal(PAT_HUMAN, esc.rule, esc.loop_exhausted_why), null];
    if (core.pattern !== PAT_SINGLE && core.pattern !== PAT_DECOMPOSE) return [core, effort];
    return [escalateSingle(core, effort, desc, rules), null];
  }

  function forcedDecompose(core, rules) {
    var id = rules.override.decompose_rule;
    var forced = rules.rules.filter(function (r) { return r.id === id; })[0];
    return copy(core, {
      pattern: forced.then.pattern, profile: decomposeProfile(rules), review: truthy(forced.then.review),
      rule: forced.id, why: rules.override.decompose_why, review_policy: null
    });
  }

  function patternOverride(core, desc, rules) {
    var wanted = desc.user_override.pattern;
    var skips = rules.override.single_skips;
    if (wanted === PAT_SINGLE && skips.indexOf(core.rule) !== -1) return firstMatch(desc, rules, skips);
    if (wanted === PAT_DECOMPOSE && desc.depth === 0 && core.pattern !== PAT_DECOMPOSE) {
      return forcedDecompose(core, rules);
    }
    return core;
  }

  function profileOverride(result, desc, rules) {
    var ov = desc.user_override;
    var skips = rules.override.single_skips;
    if (skips.indexOf(result.rule) !== -1) {
      result = firstMatch(desc, rules, skips);
      var note = fmt(rules.override.profile_note, { profile: ov.profile });
      result = copy(result, { why: result.why + '; ' + note, noted: true });
    }
    var keepsReview = result.review || result.pattern === PAT_LOOP;
    return copy(result, { pattern: PAT_SINGLE, profile: ov.profile, review: keepsReview });
  }

  function effortChanged(result, effort, rules) {
    if (!effort || result.profile === null) return false;
    var entry = rules.ladder[result.profile];
    var family = entry.model_family;
    return clampEffort(effort, family, rules) !== clampEffort(entry.effort, family, rules);
  }

  // U0: returns [core, effortOverride].
  function applyOverride(core, desc, rules) {
    var ov = desc.user_override;
    if (!truthy(ov) || core.pattern === PAT_HUMAN) return [core, null];
    var result = patternOverride(core, desc, rules);
    if (ov.profile !== undefined) result = profileOverride(result, desc, rules);
    var effort = (result.pattern === PAT_SINGLE || result.pattern === PAT_DECOMPOSE) && ov.effort !== undefined
      ? ov.effort : null;
    var changed = result.pattern !== core.pattern || result.profile !== core.profile || result.rule !== core.rule;
    if (changed || effortChanged(result, effort, rules)) {
      result = copy(result, { rule: rules.override.rule + '(' + result.rule + ')' });
    }
    return [result, effort];
  }

  function coreSelect(desc, rules) {
    var d0 = copy(desc, { attempt: 0 });
    return applyOverride(firstMatch(d0, rules), d0, rules);
  }

  // A family with `higher_price_over` charges more per token above that prompt size; say so in the rationale.
  function makeRationale(core, family, effort, desc, rules) {
    var text = family + '-' + effort + ' (' + core.profile + ') via ' + core.rule + ': ' + core.why + '.';
    var limit = rules.families[family].higher_price_over;
    if (limit && desc.est_context_tokens > limit) {
      text += ' Context ' + desc.est_context_tokens + ' exceeds ' + limit + ' tokens (higher ' + family + ' price tier).';
    }
    return text;
  }

  function needsReview(core, desc, rules) {
    return core.review || (desc.writes_code && rules.review_when_code_profiles.indexOf(core.profile) !== -1);
  }

  function nextOnFailure(entry, family, effortOverride, core, desc, rules) {
    var esc = rules.escalation;
    var capped = desc.attempt + 1 >= esc.max_attempt;
    if (capped || offLadder(effortOverride, family, rules)) return PAT_HUMAN;
    if (core.pattern === PAT_SINGLE && desc.writes_code && entry.escalates_to === esc.code_loop_profile) {
      return esc.code_loop_pattern;
    }
    return entry.escalates_to;
  }

  function deriveUnit(pattern, desc, rules) {
    if (pattern === PAT_REFINE || pattern === PAT_HUMAN) return [null, null];
    var ur = rules.unit_rules;
    var isChildPattern = ur.child_session_patterns.indexOf(pattern) !== -1;
    var isChild = desc.writes_code || ur.child_session_work_kinds.indexOf(desc.work_kind) !== -1 || isChildPattern;
    if (!isChild) return [UNIT_TASK, null];
    var writes = desc.writes_code || isChildPattern;
    var target = writes ? (desc.integration_branch || ur.pr_target_placeholder) : null;
    return [UNIT_CHILD, target];
  }

  function deriveLocation(pattern, profile, unit, desc, rules) {
    if (pattern === PAT_REFINE || pattern === PAT_HUMAN) return null;
    var ex = rules.execution;
    var cloud = ex.cloud_enabled && desc.local_only === false && unit === UNIT_CHILD &&
      ex.cloud_patterns.indexOf(pattern) !== -1 && ex.cloud_profiles.indexOf(profile) !== -1 &&
      ex.cloud_excluded_work_kinds.indexOf(desc.work_kind) === -1;
    return cloud ? 'cloud' : 'local';
  }

  function step(rules, profile, name, unit, extra) {
    var entry = rules.ladder[profile];
    return copy({
      step: name, profile: profile, model_family: entry.model_family,
      effort: clampEffort(entry.effort, entry.model_family, rules), unit: unit
    }, extra);
  }

  function buildLoop(desc, rules) {
    var tpl = rules.patterns[PAT_LOOP];
    var coord = step(rules, tpl.coordinator_profile, 'coordinator', UNIT_CHILD, { persona: tpl.persona });
    delete coord.step;
    delete coord.unit;
    var steps = [
      step(rules, tpl.implement.by_novelty[desc.novelty], 'implement', tpl.implement.unit),
      step(rules, tpl.review.profile, 'review', tpl.review.unit,
           { agent: tpl.review.agent, fresh_context: tpl.review.fresh_context }),
      step(rules, tpl.fix.profile, 'fix', tpl.fix.unit)
    ];
    return { coordinator: coord, steps: steps, max_cycles: tpl.max_cycles,
             closing_review: tpl.closing_review, on_exhausted: tpl.on_exhausted };
  }

  function buildReviewPolicy(policy, rules) {
    function role(profile, extra) {
      var entry = rules.ladder[profile];
      return copy({ profile: profile, model_family: entry.model_family,
                    effort: clampEffort(entry.effort, entry.model_family, rules) }, extra);
    }
    return {
      reviewer: role(policy.reviewer_profile, { agent: rules.patterns[PAT_LOOP].review.agent }),
      fix: role(policy.fix_profile), max_fix_rounds: policy.max_fix_rounds,
      on_unresolved: policy.on_unresolved
    };
  }

  function loopResponse(resp, desc, core, rules) {
    var tpl = rules.patterns[PAT_LOOP];
    Object.assign(resp, buildLoop(desc, rules), { requires_independent_review: true, next_on_failure: PAT_HUMAN });
    var c = resp.coordinator;
    resp.rationale = PAT_LOOP + ' (' + c.persona + ' ' + c.model_family + '-' + c.effort + ') via ' +
      core.rule + ': ' + core.why + '; ' + tpl.why + '.';
    return resp;
  }

  function buildResponse(desc, core, effortOverride, rules) {
    var resp = {
      id: desc.id, pattern: core.pattern, profile: null, model_family: null, model_id: null, effort: null,
      loop_cap: rules.loop_cap, requires_independent_review: false, next_on_failure: null,
      unit: null, pr_target: null, execution_location: null, rule: core.rule, rationale: ''
    };
    var unit = deriveUnit(core.pattern, desc, rules);
    resp.unit = unit[0];
    resp.pr_target = unit[1];
    resp.execution_location = deriveLocation(core.pattern, core.profile, unit[0], desc, rules);
    if (core.pattern === PAT_LOOP) return loopResponse(resp, desc, core, rules);
    var profile = core.profile;
    if (profile === null) {
      resp.rationale = core.pattern + ' via ' + core.rule + ': ' + core.why + '.';
      return resp;
    }
    var entry = rules.ladder[profile];
    var family = entry.model_family;
    var effort = clampEffort(effortOverride || entry.effort, family, rules);
    Object.assign(resp, {
      profile: profile, model_family: family, effort: effort,
      requires_independent_review: !!needsReview(core, desc, rules),
      next_on_failure: nextOnFailure(entry, family, effortOverride, core, desc, rules),
      rationale: makeRationale(core, family, effort, desc, rules)
    });
    if (core.review_policy) resp.review_policy = buildReviewPolicy(core.review_policy, rules);
    return resp;
  }

  function checkRequest(item, rules) {
    var ov = item.user_override || {};
    if (ov.pattern === PAT_DECOMPOSE && (ov.profile !== undefined || ov.effort !== undefined)) {
      throw new InvalidInput('$.user_override: ' + rules.override.reject_combined);
    }
    if (item.work_kind !== WK_PLAN) return;
    if (item.writes_code) {
      throw new InvalidInput('$.writes_code: work_kind=plan cannot write code (the planner is read-only and never opens a PR)');
    }
    if (ov.pattern === PAT_DECOMPOSE) {
      throw new InvalidInput('$.user_override: work_kind=plan cannot be combined with pattern=decompose (there are no nested planners)');
    }
  }

  // Validate against data/schema.js before any default or rule is applied.
  function select(descriptor, rules, schema) {
    rules = rules || (typeof window !== 'undefined' ? window.WORKSHOP_RULES : undefined);
    if (!rules) throw new InvalidInput('rules are required (load data/rules.js first)');
    validate(descriptor, requestSchema(schema));
    checkRequest(descriptor, rules);
    var desc = withDefaults(descriptor, rules);
    var res = coreSelect(desc, rules);
    var core = res[0], effort = res[1];
    if (desc.attempt >= 1) {
      res = escalate(core, effort, desc, rules);
      core = res[0];
      effort = res[1];
    }
    return buildResponse(desc, core, effort, rules);
  }

  return { select: select, validate: validate, InvalidInput: InvalidInput };
});
