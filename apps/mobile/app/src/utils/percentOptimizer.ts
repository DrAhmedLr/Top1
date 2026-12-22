import type { OptimizerPreferences } from '../stores/authStore';
import { buildGuestDay1Preset, shortMetricName, type LocalePick } from './tierPresentation';

export interface OptimizerCheckInput {
  metricId: string;
  value: number;
  topPercent: number;
  loadKg?: number;
  reps?: number;
}

export interface OptimizerBottleneck {
  metricId: string;
  metricName: string;
  currentTopPercent: number;
  targetTopPercent: number;
  overallImpactLabel: string;
  probability: number;
  actionCue: string;
}

export interface OptimizerLeverItem {
  id: string;
  title: string;
  doseOrTarget: string;
  tag: string;
  detail: string;
}

export interface OptimizerDailyAction {
  id: string;
  label: string;
  category: 'training' | 'nutrition' | 'supplement' | 'recovery';
  impactTag: string;
}

export interface PercentUpgradeProtocol {
  currentOverallPercent: number | null;
  projectedOverallPercent: number | null;
  horizonWeeks: number;
  successProbability: number;
  bottlenecks: OptimizerBottleneck[];
  resolvedBodyComp: 'lean_cut' | 'recomp' | 'lean_gain';
  trainingLevers: OptimizerLeverItem[];
  nutritionLevers: OptimizerLeverItem[];
  supplementLevers: OptimizerLeverItem[];
  recoveryLevers: OptimizerLeverItem[];
  supplementsAgeGated: boolean;
  dailyActions: OptimizerDailyAction[];
  topSessionPreset: ReturnType<typeof buildGuestDay1Preset>;
}

const RELATIVE_BW_METRICS = new Set(['pushups', 'pullups', 'dips', 'dead_hang', 'run_5k', 'sprint_400m']);

function buildTargetedActionCue(
  metricId: string,
  tier: OptimizerPreferences['equipmentTier'],
  l: LocalePick
): string {
  switch (metricId) {
    case 'pullups':
    case 'pullup_1rm':
      return l(
        '3×/wk weighted or strict vertical pull + 2× dead-hang sets',
        '3×/sem tractions strictes + 2 séries suspension',
        '3×/أسبوع عقلة + مجموعتا تعلق'
      );
    case 'pushups':
    case 'dips':
      return l(
        'High-rep cluster sets + tempo chest presses (RPE 8)',
        'Séries en cluster + développés tempo (RPE 8)',
        'مجموعات متكررة + ضغط صدر بوتيرة بطيئة'
      );
    case 'bench_1rm':
      return tier === 'bodyweight'
        ? l('Weighted/tempo push-ups + deficit dips 3×/wk', 'Pompes tempo + dips 3×/sem', 'ضغط بوتيرة بطيئة + غطس 3×/أسبوع')
        : l('2×/wk heavy press (4–6 reps) + triceps accessory', '2×/sem développé lourd (4–6) + triceps', '2×/أسبوع ضغط ثقيل (4–6) + ترايسبس');
    case 'squat_1rm':
    case 'deadlift_1rm':
      return tier === 'bodyweight'
        ? l('Split squats + Nordic lowers 3×/wk', 'Squats bulgares + excentrique 3×/sem', 'سكوات بلغاري 3×/أسبوع')
        : l('2×/wk heavy lower compound + posterior chain', '2×/sem jambes lourdes + chaîne postérieure', '2×/أسبوع أرجل ثقيل + السلسلة الخلفية');
    case 'dead_hang':
      return l('3× max-tension hangs + forearm carries', '3× suspensions max + portés avant-bras', '3× تعلق أقصى + قبضة');
    case 'run_5k':
    case 'sprint_400m':
      return l('2× Zone 2 runs + 1× interval pace session', '2× footing Zone 2 + 1× fractionné', '2× جري هادئ + 1× سرعات');
    default:
      return l('2–3× focused sessions targeting your lowest % axis', '2–3× séances ciblées sur ton axe prioritaire', '2–3× جلسات موجهة لأضعف محور');
  }
}

/**
 * Computes a holistic, highest-probability % Upgrade Protocol across Training,
 * Nutrition/Body Composition, Evidence-Based Supplements, and Recovery.
 */
export function computePercentUpgradeProtocol(params: {
  bodyweightKg: number;
  sex: 'Male' | 'Female';
  age: number;
  unitWeight: 'kg' | 'lbs';
  checks: readonly OptimizerCheckInput[];
  prefs: OptimizerPreferences;
  l: LocalePick;
}): PercentUpgradeProtocol {
  const { bodyweightKg, age, prefs, l } = params;
  const bwKg = Math.max(35, Math.min(250, bodyweightKg || 75));
  const horizonWeeks = 6;

  // Sort weakest first (highest topPercent = biggest room to climb)
  const sorted = [...params.checks]
    .filter((c) => Number.isFinite(c.topPercent) && c.topPercent > 0)
    .sort((a, b) => b.topPercent - a.topPercent);

  const currentOverallPercent =
    sorted.length > 0
      ? Number(
          (
            10 **
            (sorted.reduce((s, c) => s + Math.log10(Math.max(0.01, Math.min(100, c.topPercent))), 0) /
              sorted.length)
          ).toFixed(1)
        )
      : null;

  // Dynamic success probability based on chosen levers (bounded realistically 62%..91%)
  const freqBonus = prefs.daysPerWeek >= 4 ? 8 : prefs.daysPerWeek === 3 ? 5 : 0;
  const nutritionBonus = prefs.includeNutrition ? 7 : 0;
  const suppBonus = prefs.includeSupplements && age >= 18 ? 4 : 0;
  const bodyCompBonus = prefs.bodyCompGoal !== 'recomp' ? 2 : 3;
  const successProbability = Math.max(62, Math.min(91, 68 + freqBonus + nutritionBonus + suppBonus + bodyCompBonus));

  // Projected 6-week % gain multiplier driven by active pillars
  const gainFactor =
    0.72 -
    (prefs.daysPerWeek >= 4 ? 0.06 : prefs.daysPerWeek === 3 ? 0.03 : 0) -
    (prefs.includeNutrition ? 0.05 : 0) -
    (prefs.includeSupplements && age >= 18 ? 0.03 : 0);

  const bottlenecks: OptimizerBottleneck[] = sorted.slice(0, 3).map((chk, idx) => {
    const targetPct = Number(
      Math.max(0.2, chk.topPercent * Math.max(0.45, gainFactor - idx * 0.01)).toFixed(
        chk.topPercent < 5 ? 1 : 0
      )
    );
    const impactPts = Math.max(
      1,
      Math.round((chk.topPercent - targetPct) / Math.max(1, sorted.length))
    );
    return {
      metricId: chk.metricId,
      metricName: shortMetricName(chk.metricId, chk.metricId, l),
      currentTopPercent: chk.topPercent,
      targetTopPercent: Math.min(chk.topPercent, targetPct),
      overallImpactLabel: `-${impactPts}% ${l('overall', 'global', 'عام')}`,
      probability: Math.max(60, Math.min(93, successProbability - idx * 5)),
      actionCue: buildTargetedActionCue(chk.metricId, prefs.equipmentTier, l),
    };
  });

  const projectedOverallPercent =
    currentOverallPercent !== null
      ? Number(
          Math.max(
            0.2,
            currentOverallPercent * Math.max(0.48, gainFactor)
          ).toFixed(currentOverallPercent < 5 ? 1 : 0)
        )
      : null;

  // Decide optimal body-composition lever automatically based on weakest metric
  const primaryWeakId = sorted[0]?.metricId ?? 'pushups';
  const resolvedBodyComp: 'lean_cut' | 'recomp' | 'lean_gain' =
    prefs.bodyCompGoal !== 'auto'
      ? prefs.bodyCompGoal
      : RELATIVE_BW_METRICS.has(primaryWeakId)
        ? 'recomp'
        : 'lean_gain';

  const proteinG = Math.round(bwKg * 2.0);
  const waterL = (bwKg * 0.038).toFixed(1);
  const caffeineMg = Math.min(360, Math.max(120, Math.round(bwKg * 3)));

  // 1. Training Levers
  const trainingLevers: OptimizerLeverItem[] =
    bottlenecks.length > 0
      ? bottlenecks.slice(0, 2).map((b) => ({
          id: `train_${b.metricId}`,
          title: b.metricName,
          doseOrTarget: `${prefs.daysPerWeek}×/wk · ${prefs.sessionMinutes}m · RPE ${prefs.targetRpe}`,
          tag: b.overallImpactLabel,
          detail: b.actionCue,
        }))
      : [
          {
            id: 'train_base',
            title: l('Balanced Progression Block', 'Bloc équilibré', 'برنامج متوازن'),
            doseOrTarget: `${prefs.daysPerWeek}×/wk · ${prefs.sessionMinutes}m · RPE ${prefs.targetRpe}`,
            tag: l('Core lever', 'Levier clé', 'ركيزة أساسية'),
            detail: l(
              'Progressive overload across push, pull, legs & hang',
              'Surcharge progressive sur poussée, tirage, jambes',
              'تدرج الحمل في الدفع والسحب والأرجل'
            ),
          },
        ];

  // 2. Nutrition & Body Comp Levers
  const bodyCompDesc =
    resolvedBodyComp === 'lean_cut'
      ? l(
          '−350 kcal/day · raises strength-to-weight fast',
          '−350 kcal/j · booste le ratio force/poids',
          '−350 سعرة/يوم · يرفع القوة مقابل الوزن'
        )
      : resolvedBodyComp === 'lean_gain'
        ? l(
            '+250 kcal/day · fuels heavier 1RM progression',
            '+250 kcal/j · accélère les charges max',
            '+250 سعرة/يوم · يدعم زيادة الأوزان'
          )
        : l(
            'Maintenance kcal · trims fat while holding strength',
            'Maintien kcal · affine en gardant la force',
            'سعرات الثبات · خسارة دهون مع الحفاظ على القوة'
          );

  const nutritionLevers: OptimizerLeverItem[] = prefs.includeNutrition
    ? [
        {
          id: 'nut_protein',
          title: l('Daily Protein', 'Protéines quotidiennes', 'البروتين اليومي'),
          doseOrTarget: `${proteinG} g / day`,
          tag: 'Grade A',
          detail: l('2.0 g/kg across 3–4 meals for muscle retention & repair.', '2,0 g/kg répartis sur 3–4 repas.', '2.0 جم/كجم موزعة على 3–4 وجبات.'),
        },
        {
          id: 'nut_comp',
          title:
            resolvedBodyComp === 'lean_cut'
              ? l('Lean Power-to-Weight Cut', 'Sèche ratio poids/puissance', 'تنشيف لتحسين النسبة')
              : resolvedBodyComp === 'lean_gain'
                ? l('Lean Strength Surplus', 'Surplus sec force', 'فائض نظيف للقوة')
                : l('Body Recomposition', 'Recomposition', 'إعادة تشكيل الجسم'),
          doseOrTarget:
            resolvedBodyComp === 'lean_cut'
              ? '−350 kcal'
              : resolvedBodyComp === 'lean_gain'
                ? '+250 kcal'
                : '0 kcal',
          tag: l('High ROI', 'Fort impact', 'أثر عالٍ'),
          detail: bodyCompDesc,
        },
        {
          id: 'nut_fuel',
          title: l('Pre-Session Carbs & Water', 'Glucides & hydratation', 'كربوهيدرات وماء'),
          doseOrTarget: `40 g carbs · ${waterL} L`,
          tag: l('Performance', 'Performance', 'أداء'),
          detail: l('Eat 60–90 min before training or retests.', '60–90 min avant séance ou retest.', 'قبل التمرين أو الاختبار بـ 60–90 دقيقة.'),
        },
      ]
    : [];

  // 3. Evidence-Based Supplements (strictly age >= 18)
  const supplementsAgeGated = age < 18;
  const supplementLevers: OptimizerLeverItem[] =
    prefs.includeSupplements && !supplementsAgeGated
      ? [
          {
            id: 'supp_creatine',
            title: l('Creatine Monohydrate', 'Créatine monohydrate', 'كرياتين مونوهيدرات'),
            doseOrTarget: '5 g / day',
            tag: 'Grade A',
            detail: l('Any time daily; saturates ATP for reps & 1RM.', 'Chaque jour ; soutient force et répétitions.', 'يومياً لدعم القوة والتكرارات.'),
          },
          {
            id: 'supp_caffeine',
            title: l('Pre-Retest Caffeine', 'Caféine pré-retest', 'كافيين قبل الاختبار'),
            doseOrTarget: `${caffeineMg} mg`,
            tag: 'Grade A',
            detail: l('45 min before key tests only (skip late evening).', '45 min avant les tests clés uniquement.', 'قبل الاختبارات المهمة بـ 45 دقيقة.'),
          },
          {
            id: 'supp_electrolytes',
            title: l('Electrolytes', 'Électrolytes', 'إلكتروليتات'),
            doseOrTarget: '500–1000 mg Na',
            tag: 'Grade A',
            detail: l('Supports nerve firing & grip/hang endurance.', 'Soutient la contraction et la poigne.', 'يدعم الأعصاب وقدرة التعلق.'),
          },
          {
            id: 'supp_magnesium',
            title: l('Magnesium Glycinate', 'Magnésium glycinate', 'مغنيسيوم جلايسينات'),
            doseOrTarget: '300 mg PM',
            tag: 'Grade B',
            detail: l('Supports deep sleep recovery before retest days.', 'Soutient le sommeil et la récupération.', 'يدعم النوم العميق والتعافي.'),
          },
        ]
      : [];

  // 4. Recovery & Retest Cadence
  const recoveryLevers: OptimizerLeverItem[] = [
    {
      id: 'rec_sleep',
      title: l('Sleep Floor', 'Sommeil minimal', 'النوم اليومي'),
      doseOrTarget: '7.5–9 h',
      tag: l('Recovery', 'Récup.', 'تعافي'),
      detail: l('Primary driver for strength adaptation & PRs.', 'Pilier principal des gains de force.', 'الركيزة الأهم لتطور القوة.'),
    },
    {
      id: 'rec_retest',
      title: l('Retest Window', 'Fenêtre de retest', 'موعد إعادة الاختبار'),
      doseOrTarget: l('Every 14 days', 'Tous les 14 j', 'كل 14 يوماً'),
      tag: l('48h taper', 'Allègement 48h', 'تخفيف 48 ساعة'),
      detail: l('Ease off heavy work 48h before testing your new %.', 'Allège 48h avant pour un vrai record.', 'خفف الحمل 48 ساعة قبل الاختبار.'),
    },
  ];

  // Daily actionable check-offs for HomeTabScreen
  const dailyActions: OptimizerDailyAction[] = [
    ...(prefs.includeNutrition
      ? [
          {
            id: 'daily_protein',
            label: l(`Hit ${proteinG}g protein`, `${proteinG}g protéines`, `${proteinG} جم بروتين`),
            category: 'nutrition' as const,
            impactTag: '+%',
          },
        ]
      : []),
    ...(prefs.includeSupplements && !supplementsAgeGated
      ? [
          {
            id: 'daily_creatine',
            label: l('Creatine 5g', 'Créatine 5g', 'كرياتين 5 جم'),
            category: 'supplement' as const,
            impactTag: 'Grade A',
          },
        ]
      : []),
    {
      id: 'daily_sleep',
      label: l('7.5h+ sleep', 'Sommeil 7h30+', 'نوم 7.5+ س'),
      category: 'recovery',
      impactTag: '+%',
    },
    {
      id: 'daily_hydration',
      label: l(`${waterL}L water`, `${waterL}L eau`, `${waterL} لتر ماء`),
      category: 'nutrition',
      impactTag: 'Hydrate',
    },
  ];

  const topSessionPreset = buildGuestDay1Preset(prefs.equipmentTier, l);

  return {
    currentOverallPercent,
    projectedOverallPercent,
    horizonWeeks,
    successProbability,
    bottlenecks,
    resolvedBodyComp,
    trainingLevers,
    nutritionLevers,
    supplementLevers,
    recoveryLevers,
    supplementsAgeGated,
    dailyActions,
    topSessionPreset,
  };
}
