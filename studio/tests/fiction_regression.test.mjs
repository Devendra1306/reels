import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFictionScript, isFictionalMode } from '../story_quality.mjs';
import { buildCharacterBible, validateCharacterContinuity } from '../character_bible.mjs';
import { planVisualScenes } from '../scene_planner.mjs';
import { validateScenePlans } from '../scene_validator.mjs';
import { normalizeTenglishForTTS } from '../tenglish_normalizer.mjs';
import { buildWordAlignments } from '../voice_alignment.mjs';
import { buildTopicAwareHtml } from '../scene_renderer.mjs';
import { checkActionCapability } from '../action_registry.mjs';

const SCENARIOS = [
  { topic: 'What if giant mosquitoes started chasing humans in Hyderabad?', mode: 'whatif_comedy', envHint: 'street_chaos', charAction: 'chase' },
  { topic: 'What if street dogs suddenly started speaking Telugu?', mode: 'absurd_indian_comedy', envHint: 'street_chaos', charAction: 'talk' },
  { topic: 'What if humans displayed live battery percentages over their heads?', mode: 'whatif_comedy', envHint: 'office_desk', charAction: 'panic' },
  { topic: 'What if Earth gravity disappeared for 10 minutes?', mode: 'whatif_science', envHint: 'space_cosmos', charAction: 'float' },
  { topic: 'What if aliens landed in an Andhra Pradesh village?', mode: 'scifi_comedy', envHint: 'alien_landing_andhra', charAction: 'look_around' },
  { topic: 'What if money actually grew on trees in every backyard?', mode: 'whatif_comedy', envHint: 'forest_meadow', charAction: 'jump' },
  { topic: 'What if college students could respawn after failing exams?', mode: 'fantasy_comedy', envHint: 'college_classroom', charAction: 'shock' },
  { topic: 'What if smartphones started reading our private thoughts out loud?', mode: 'whatif_comedy', envHint: 'home_living_room', charAction: 'panic' },
  { topic: 'What if animals opened Instagram and YouTube accounts?', mode: 'whatif_comedy', envHint: 'street_chaos', charAction: 'laugh' },
  { topic: 'What if humans received monthly OS software updates while sleeping?', mode: 'scifi_comedy', envHint: 'office_desk', charAction: 'interact' }
];

for (let idx = 0; idx < SCENARIOS.length; idx++) {
  const sc = SCENARIOS[idx];
  test(`Scenario ${idx + 1}: ${sc.topic}`, () => {
    assert.equal(isFictionalMode(sc.mode), true);

    const bible = buildCharacterBible({ topic: sc.topic });
    assert.ok(bible.characters.length >= 2);
    const heroId = bible.characters[0].id;
    const partnerId = bible.characters[1].id;

    const scenes = [
      { purpose: 'Absurd premise', vo: `Okkasaari imagine cheyyandi, ${sc.topic.toLowerCase()} jarigithe mana life ela untundo!`, cap: `Imagine: ${sc.topic}`, storyEvent: 'Hypothetical rule activates', characterActions: [{ characterId: heroId, action: 'shock', expression: 'shocked' }] },
      { purpose: 'Immediate consequence', vo: `Ventane Raju bayataki vellagane shock ayyi gattiga arichadu.`, cap: 'Raju immediately panics outside.', storyEvent: 'Hero reacts to new rule', characterActions: [{ characterId: heroId, action: sc.charAction, expression: 'panicked' }] },
      { purpose: 'Escalating chaos', vo: `Road meeda auto drivers nunchi office bosses varaku andaru tension lo parigedutunnaru.`, cap: 'Street and office chaos erupts.', storyEvent: 'Everyday Telugu chaos escalates', characterActions: [{ characterId: partnerId, action: 'run', expression: 'panicked' }] },
      { purpose: 'Unexpected logic', vo: `Kani ee kotha rule valla kirana shop bills kuda automatic ga double aipoyayi.`, cap: 'Unexpected everyday bill twist.', storyEvent: 'Logical world consequence', characterActions: [{ characterId: heroId, action: 'point', expression: 'angry' }] },
      { purpose: 'Fictional twist', vo: `Asalu twist entante partner kuda smug ga navvuthoo selfie teesukunnadu.`, cap: 'Partner takes a smug selfie!', storyEvent: 'Comedic character twist', characterActions: [{ characterId: partnerId, action: 'laugh', expression: 'smug' }] },
      { purpose: 'Comedy payoff', vo: `Last ki artham aindi entante manushula kante ee chaos ye ekkuva entertaining ga undi!`, cap: 'Ultimate comedy payoff!', storyEvent: 'Final punchline payoff', characterActions: [{ characterId: heroId, action: 'laugh', expression: 'happy' }] }
    ];

    const ctaLine = `Ilanti crazy What-If comedy kosam @manacontentbro ni follow avvandi!`;
    const scriptCheck = validateFictionScript({ ctaLine, scenes });
    assert.equal(scriptCheck.passed, true, `Script issues: ${scriptCheck.issues.join(', ')}`);

    const { scenePlans } = planVisualScenes({ topic: sc.topic, scenes, characterBible: bible });
    assert.equal(scenePlans.length, 6);

    const contCheck = validateCharacterContinuity(bible, scenePlans);
    assert.equal(contCheck.passed, true);

    const visCheck = validateScenePlans({ topic: sc.topic, contentMode: sc.mode, scenes, scenePlans, characterBible: bible });
    assert.equal(visCheck.passed, true, `Visual issues: ${visCheck.issues.join(', ')}`);

    const norm = normalizeTenglishForTTS(scenes[0].vo, { personality: 'excited' });
    assert.ok(norm.ttsText.length > 10);

    const alignments = buildWordAlignments(scenes, [0, 5, 10, 15, 20, 25], [5, 10, 15, 20, 25, 30]);
    assert.equal(alignments.length, 6);
    assert.ok(alignments[0].length >= 4);

    const html = buildTopicAwareHtml({
      scenes,
      scenePlans,
      visualBible: { ...bible, world: scenePlans[0].environmentId },
      wordAlignments: alignments,
      ctaLine,
      starts: [0, 5, 10, 15, 20, 25],
      ends: [5, 10, 15, 20, 25, 30],
      totalDuration: 30
    });
    assert.ok(html.includes('@manacontentbro'));
    assert.ok(html.includes('drawCharacter'));
  });
}

test('Action capability registry resolves aliases and flags unsupported actions cleanly', () => {
  const mapped = checkActionCapability('human', 'sprint');
  assert.equal(mapped.supported, true);
  assert.equal(mapped.resolvedAction, 'run');

  const unsupported = checkActionCapability('human', 'teleport_backflip');
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.resolvedAction, 'react');
  assert.ok(unsupported.warning);
});
