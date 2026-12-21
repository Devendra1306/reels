export const SUPPORTED_ENVIRONMENTS = {
  street_chaos: { label: 'Indian City Street & Auto Stand', sky: ['#1E293B', '#334155'], ground: '#475569', accent: '#F59E0B' },
  home_living_room: { label: 'Middle-Class Living Room', sky: ['#1F2937', '#374151'], ground: '#78350F', accent: '#FBBF24' },
  college_classroom: { label: 'College Classroom & Exam Hall', sky: ['#0F172A', '#1E3A8A'], ground: '#92400E', accent: '#38BDF8' },
  office_desk: { label: 'IT Office & Cubicle', sky: ['#090D16', '#1E293B'], ground: '#334155', accent: '#10B981' },
  supermarket_market: { label: 'Kirana & Street Market', sky: ['#1E1B4B', '#312E81'], ground: '#57534E', accent: '#EC4899' },
  alien_landing_andhra: { label: 'Andhra Village & Highway', sky: ['#064E3B', '#0F172A'], ground: '#3F6212', accent: '#22D3EE' },
  space_cosmos: { label: 'Deep Space & Zero Gravity', sky: ['#050816', '#1E1B4B'], ground: '#0F172A', accent: '#F97316' },
  tech_lab: { label: 'Futuristic Tech Lab', sky: ['#090A10', '#111827'], ground: '#1E293B', accent: '#22D3EE' },
  forest_meadow: { label: 'Park & Money Tree Garden', sky: ['#064E3B', '#14532D'], ground: '#15803D', accent: '#FDE047' },
  ocean_depth: { label: 'Deep Ocean Coral Reef', sky: ['#042F2E', '#0F766E'], ground: '#115E59', accent: '#38BDF8' },
  temple_courtyard: { label: 'Ancient Stone Temple', sky: ['#1C1917', '#44403C'], ground: '#78350F', accent: '#F59E0B' }
};

export const SUPPORTED_PROPS = [
  'smartphone', 'chai_cup', 'battery_bar', 'money_tree', 'exam_paper',
  'auto_rickshaw', 'giant_mosquito', 'ufo_saucer', 'cash_bundle', 'thought_bubble',
  'sofa', 'laptop', 'microphone', 'dog_bowl', 'floating_chair'
];

export const CAMERA_FRAMINGS = [
  'establishing_shot', 'tracking', 'punch_in', 'whip_pan', 'reaction_closeup', 'callback'
];

export function resolveEnvironmentFromText(text = '', fallback = 'street_chaos') {
  const low = text.toLowerCase();
  if (/classroom|exam|college|school|student|teacher|bench|marks/.test(low)) return 'college_classroom';
  if (/office|boss|manager|meeting|laptop|software|update|work/.test(low)) return 'office_desk';
  if (/home|sofa|tv|mom|dad|amma|nanna|kitchen|bedroom|chai/.test(low)) return 'home_living_room';
  if (/alien|ufo|andhra|village|panchayat|highway|tractor/.test(low)) return 'alien_landing_andhra';
  if (/space|gravity|float|orbit|planet|black hole|astronaut/.test(low)) return 'space_cosmos';
  if (/tree|garden|park|money|branch|leaf|forest|bee|flower/.test(low)) return 'forest_meadow';
  if (/market|shop|kirana|bill|cash|atm|bank/.test(low)) return 'supermarket_market';
  if (/ocean|sea|octopus|fish|water|whale/.test(low)) return 'ocean_depth';
  if (/temple|ramappa|ancient|sculpture|stone/.test(low)) return 'temple_courtyard';
  if (/street|road|auto|traffic|bus|dog|mosquito|city|friend/.test(low)) return 'street_chaos';
  return SUPPORTED_ENVIRONMENTS[fallback] ? fallback : 'street_chaos';
}

export function extractPropsFromText(text = '') {
  const low = text.toLowerCase();
  const props = [];
  if (/phone|smartphone|whatsapp|insta|app|reel|mobile|social media/.test(low)) props.push('smartphone');
  if (/battery|charge|percent|powerbank/.test(low)) props.push('battery_bar');
  if (/money|cash|rupee|note|tree|crore|salary/.test(low)) props.push('money_tree', 'cash_bundle');
  if (/mosquito|doma|insect|bite/.test(low)) props.push('giant_mosquito');
  if (/ufo|alien|spaceship/.test(low)) props.push('ufo_saucer');
  if (/exam|paper|marks|book|respawn/.test(low)) props.push('exam_paper');
  if (/thought|mind|secret|brain/.test(low)) props.push('thought_bubble');
  if (/chai|tea|coffee|cup/.test(low)) props.push('chai_cup');
  if (/auto|traffic|road/.test(low)) props.push('auto_rickshaw');
  if (/gravity|float/.test(low)) props.push('floating_chair');
  return [...new Set(props)].slice(0, 4);
}
