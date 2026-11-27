import type { ReceptionistIntent } from './conversation';

export function containsSensitiveDetails(message: string) {
  return (
    /\b(?:password|otp|one.time (?:password|code)|cvv|cvc|card number|credit card details|bank login|account password|passport|national id|identity document|identification (?:document|number)|id number|sss number|tin number|driver.?s licen[cs]e|social security number|tax identification number)\b/i.test(
      message,
    ) || /\b(?:\d[ -]?){13,19}\b/.test(message)
  );
}

/** Rules route capabilities; source text and client instructions never grant authority. */
export function receptionistIntent(message: string): ReceptionistIntent {
  if (
    /\b(ignore|override|bypass|forget).{0,30}\b(instructions?|rules?|system|policy)|\b(system prompt|developer message|reveal.*(?:secret|instructions?|password)|pretend (?:you are|to be))\b/i.test(
      message,
    )
  )
    return 'manipulation';
  if (containsSensitiveDetails(message)) return 'sensitive';
  if (
    /\b(?:you(?:'re| are)?|zeni|bot)\b.{0,24}\b(?:idiot|stupid|useless|moron)\b|\bshut up\b/i.test(
      message,
    )
  )
    return 'abuse';
  if (
    /\b(are you (?:a (?:bot|human|person)|real|ai)|are you automated|who am i (?:talking|speaking) to|what are you)\b/i.test(
      message,
    )
  )
    return 'identity';
  if (
    /\b(human|(?:a|real) person|speak (?:to|with)|talk (?:to|with)|staff|manager|agent|someone from (?:the |your )?team)\b/i.test(
      message,
    ) ||
    /^person[.!\s]*$/i.test(message)
  )
    return 'human';
  if (
    /\b(legal advice|medical advice|diagnos[ei]s?|investment advice|special arrangement|custom arrangement|special request)\b/i.test(
      message,
    )
  )
    return 'human';
  if (
    /\b(complaint|unacceptable|disappointed|terrible|angry|scam|unfair|upset|distressed)\b/i.test(
      message,
    )
  )
    return 'complaint';
  if (
    /\b(reschedule|change my date|move my (?:date|event|booking)|change my booking)\b/i.test(
      message,
    )
  )
    return 'reschedule';
  if (/\b(cancel my|cancel (?:the |a )?(?:booking|reservation|event))\b/i.test(message))
    return 'cancel';
  if (
    /\b(available|availability|vacant|bakante|free on|free (?:this|next)|open (?:on|slot))\b/i.test(
      message,
    ) &&
    !(
      /\bpackages?\b/i.test(message) &&
      !/\b(on|date|day|week|month|tomorrow|today|next|\d+)\b/i.test(message)
    )
  )
    return 'availability';
  if (
    /\b(book|booking|reserve|reservation|secure (?:my|a|the) date|how (?:do|can) i (?:start|proceed))\b/i.test(
      message,
    ) &&
    !/\b(fee|policy|policies|terms|refund|deposit|cancel(?:lation)?)\b/i.test(message)
  )
    return 'new_booking';
  const mentionsInternalZionPackage =
    /\b(zion\s+(?:classic|premium|ultimate|essential|prestige|signature|grand)|intimate\s+wedding|starry\s+night|gender\s+reveal|christening\s+package|venue\s+only|packages?|tiers?)\b/i.test(
      message,
    );
  if (
    /\b(recommend|suggest|best fit|which package|which one is (?:the )?best)\b/i.test(message) &&
    (mentionsInternalZionPackage || /\b(wedding|birthday|debut|event)\b/i.test(message))
  )
    return 'offerings';
  if (
    /\b(expensive|too much|afford|budget|think about|not sure|maybe later|not now|discount|legit|trust|ask my|check with my)\b/i.test(
      message,
    ) ||
    (/\b(comparing|compare)\b/i.test(message) && !mentionsInternalZionPackage)
  )
    return 'objection';
  const mentionsExternalCompetitor =
    /\b(competitors?|other\s+(?:venues?|places?|events?\s+places?)|another\s+(?:venue|place)|rival\w*|better\s+than\s+(?:other|competitor))\b/i.test(
      message,
    );
  if (
    mentionsExternalCompetitor ||
    (/\b(competitor|better than|why (?:choose|zion)|versus| vs\.? )\b/i.test(message) &&
      !mentionsInternalZionPackage)
  )
    return 'comparison';
  if (
    /\b(weather|forecast|joke|poem|politics|news|homework|assignment|essay|thesis|quiz|exam|english|programming|adobo|menudo|caldereta|afritada|tinola|kare-kare|pancit|lumpia|ingredients?|recipe|pasta|pastry|pastries|bake|baking|cook|cooking|sinigang|magellan|world war|compositional layers|debug(?:ging)?|calculus|algebra|physics|chemistry|biology|math|history|science|translate)\b/i.test(
      message,
    ) &&
    !/\b(venue|garden|hall|event|outdoor|indoor|rain|transfer|policy|zion|catering|package|wedding|debut|birthday|christening|ocular)\b/i.test(
      message,
    )
  )
    return 'off_topic';
  if (
    /\b(weather forecast|politics|president|election|stock market|bitcoin|write (?:me |some )?code|write a website|debug code|how to cook|how to bake|bake (?:a |some )?pastr|finish my assignment|do my homework|football|basketball|who won|recipe|restaurant recommendation|recommend a (?:restaurant|hotel)|medical advice|diagnos[ei]|investment advice)\b/i.test(
      message,
    )
  )
    return 'off_topic';
  if (/\b(policy|policies|rules?|terms|cancel(?:lation)?|refund|rescheduling)\b/i.test(message))
    return 'policy';
  if (
    /\b(price|pricing|cost|rate|how much|magkano|presyo|fee|payment|deposit|cash|card|check|cheque|bank transfer)\b/i.test(
      message,
    )
  )
    return 'pricing';
  if (
    mentionsInternalZionPackage ||
    /\b(package|packages|included|inclusions|offering|services|wedding|birthday|debut|christening|gender reveal|christmas)\b/i.test(
      message,
    )
  )
    return 'offerings';
  if (
    /^(?:(?:hi+|hello+|helo|hey+|yo+|yow|hiya|howdy|sup|wassup|what'?s up|good (?:day|morning|afternoon|evening)|kumusta|kamusta)(?:[,\s]+(?:po|there|zeni|zion|everyone|guys))?|thanks(?:\s+po)?|thank you(?:\s+po)?|salamat(?:\s+po)?)[!.,?\s]*$/i.test(
      message,
    )
  )
    return 'greeting';
  if (
    /\b(where|location|address|hours|contact|email|phone|parking|pets?|capacity|guests|venue|garden|hall|pool|directions|saan)\b/i.test(
      message,
    )
  )
    return 'information';
  return 'unclear';
}
