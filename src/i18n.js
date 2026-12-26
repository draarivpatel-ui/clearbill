// English and Spanish copy for the workbench. English code names, billers and findings come straight from the data and
// the engine, so exports and replay bundles never depend on the language on screen. Spanish is written from the same facts.
import { CASES, CATALOG, ENTITY, LOCALITIES } from './data.js';
import { usd } from './engine.js';

const codesEs = Object.freeze({
  99281: 'Evaluación en urgencias, nivel 1',
  99282: 'Evaluación en urgencias, nivel 2',
  99283: 'Evaluación en urgencias, nivel 3',
  99284: 'Evaluación en urgencias, nivel 4',
  99285: 'Evaluación en urgencias, nivel 5',
  99213: 'Consulta médica de seguimiento',
  71046: 'Radiografía de tórax, dos vistas',
  70551: 'Resonancia del cerebro sin contraste',
  72148: 'Resonancia lumbar sin contraste',
  74177: 'Tomografía de abdomen y pelvis con contraste',
  80053: 'Panel metabólico en sangre',
  80048: 'Panel metabólico básico en sangre',
  80061: 'Pruebas de lípidos en sangre',
  82465: 'Prueba de colesterol total',
  84478: 'Prueba de triglicéridos',
  83718: 'Prueba de colesterol HDL',
  82947: 'Medición de glucosa en sangre',
  85025: 'Recuento de células sanguíneas con diferencial',
  36415: 'Toma de muestra de sangre',
  45385: 'Colonoscopia con extirpación con asa',
  45380: 'Colonoscopia con toma de muestra',
  G0514: 'Tiempo adicional de servicio preventivo',
  G2211: 'Complemento por atención compleja continua',
});
const entitiesEs = Object.freeze({
  'demo-provider': 'Grupo médico',
  'demo-hospital': 'Hospital, servicio ambulatorio',
  'demo-lab': 'Laboratorio',
  'demo-imaging': 'Centro de imágenes',
  'demo-oono': 'Proveedor fuera de la red',
  'demo-oono-lab': 'Laboratorio fuera de la red',
  'demo-oono-imaging': 'Centro de imágenes fuera de la red',
  'demo-oonh': 'Hospital fuera de la red',
});

export const codeName = (code, language = 'en') => (language === 'es' ? codesEs[code] : CATALOG[code].name);
export const entityName = (entity, language = 'en') => (language === 'es' ? entitiesEs[entity] : ENTITY[entity]);

const en = {
  // Masthead, hero and rail
  'skip': 'Skip to workbench',
  'nav.label': 'Workbench', 'nav.audit': 'Audit', 'nav.reference': 'Reference', 'nav.worksheet': 'Worksheet',
  'nav.letter': 'Letter', 'nav.lab': 'Lab', 'nav.reasoning': 'AI Lab', 'nav.language': 'Language',
  'safety.strong': 'Fictional data only.', 'safety.rest': 'Never enter real health information (PHI), SSNs or account numbers.',
  'hero.label': 'Start here',
  'hero.problem': 'A medical bill can add up and still be wrong. Plant an error and watch ClearBill catch it.',
  'hero.plant': 'Plant a billing error', 'hero.tour': 'Take the 60-second tour', 'hero.new': 'What\'s new in v2',
  'judge.run': 'Show me', 'judge.stop': 'Stop', 'judge.title': 'Two bills, the same checks',
  'judge.scope': 'The fictional ER visit beside a clean bill. Your current bill and edits stay unchanged.',
  'judge.checking': 'Checking the ER visit with the real audit engine...',
  'judge.er': 'ER visit checked. Now the clean bill...',
  'judge.done': 'Flags are questions, not confirmed errors or savings. Zero flags does not prove a bill correct.',
  'judge.stopped': 'Demo stopped before completion. Run it again for the full comparison.',
  'judge.failed': 'The comparison did not finish. Try again.',
  'judge.result': '{flags} review flags; {matched} of {total} balance checks match.',
  'rail.label': 'Fictional scenarios', 'rail.title': 'Find a bill', 'rail.locality': 'Medicare locality', 'rail.place': 'Reference locality {letter}',
  'rail.practice': 'Practice bill', 'rail.practiceNew': 'Start blank and build your own', 'rail.practiceOpen': 'Your own bill, line by line',
  'rail.note': 'Every case is invented. Rates come from a fixed Medicare snapshot: RVU26D relative values, selected NCCI edits and 2026 poverty guidelines. Edition clearbill-2026q4-v2.',
  'offline.preparing': 'Preparing offline access', 'offline.ready': 'Offline ready',
  'offline.insecure': 'Offline setup needs HTTPS or localhost', 'offline.failed': 'Offline setup could not finish',
  'foot': 'ClearBill is a practice tool built on fictional bills. It is not medical, billing or legal advice, and nothing you type leaves this browser.',

  // Case header and money meter
  'case.customize': 'Customize this bill', 'case.jump': 'Go to audit findings ({count} {flags})', 'flag.one': 'flag', 'flag.other': 'flags',
  'meter.ask': 'to question', 'meter.of': 'of {billed} billed', 'meter.now': '{savings} to question of {billed} billed.',
  'meter.title': 'Estimated disputable savings', 'meter.adjust': 'Set the fair target',
  'meter.billed': 'Billed total', 'meter.flagged': 'Flagged charges', 'meter.above': 'Above {percent}% of Medicare', 'meter.target': 'Fair target total',
  'meter.summary': 'Billed {billed}. Flagged {flagged}. Above the benchmark {above}. Fair target {target}.',

  // Receipt and settlement
  'bill.title': 'Itemized bill', 'bill.table': 'Itemized bill and illustrative Medicare references',
  'bill.service': 'Service and biller', 'bill.units': 'Units', 'bill.charged': 'Charged', 'bill.ref': 'PFS ref.', 'bill.actions': 'Change',
  'bill.askHead': 'Ask', 'bill.ask': 'Question {amount} of line {number}',
  'bill.none': 'N/A', 'bill.comparison': 'Professional illustration only, not a hospital facility fee',
  'bill.multiple': '{multiple} the Medicare clinician rate',
  'bill.note': '* Medicare clinician-rate illustration, not a hospital facility fee, private plan allowance or savings estimate. N/A means this schedule does not price that line here.',
  'bill.empty': 'No lines yet. Add a service, or plant a classic error to see a flag.', 'bill.nodate': 'No service date',
  'eob.title': 'Explanation of benefits', 'eob.selfpay': 'Bill summary',
  'eob.billed': 'Billed charges', 'eob.adjustment': 'Contract adjustment', 'eob.selfAdjustment': 'Self-pay adjustment', 'eob.allowed': 'Allowed by this plan or biller',
  'eob.insurer': 'Plan paid', 'eob.deductible': 'Deductible', 'eob.coinsurance': 'Coinsurance', 'eob.copay': 'Copay', 'eob.patient': 'Patient responsibility',
  'eob.balances': '{matched} of {total} balance checks match.',
  'eob.estimate': 'Written estimate {estimate}. Same-biller difference {gap}. Amount screen {threshold}.',
  'eob.estimateDays': 'Written estimate {estimate}. Same-biller difference {gap}. Amount screen {threshold}, initial bill {days} days old at check.',
  'eob.noEstimate': 'There is no single matching estimate and service date for this biller.',

  // Findings
  'find.title': 'Audit findings', 'find.count': '{count} items to review',
  'find.clean': 'No flags in this example', 'find.cleanText': 'The four balance checks match, and the selected coding and duplicate checks found nothing to review. This is not proof that a bill is correct.',
  'find.blank': 'Nothing to check yet', 'find.blankText': 'Every rule runs again the moment a line is added, changed or removed.',
  'find.note': 'A flag is a question to ask, not a denial or proof of error.',
  'find.goto': 'Go to bill line {number}', 'find.source': 'CMS source', 'find.left': 'Left out of your letter',
  'find.worksheet': 'Open dispute worksheet', 'find.letter': 'Build dispute letter',
  'tag.exact-duplicate': 'Duplicate', 'tag.near-duplicate': 'Similarity', 'tag.ptp-pair-review': 'Coding pair', 'tag.ptp-no-exception': 'Coding pair',
  'tag.ptp-modifier-unverified': 'Modifier check', 'tag.ptp-documented-review': 'Documentation', 'tag.mue-units': 'Unit limit',
  'tag.gfe-threshold': 'Estimate', 'tag.gfe-context': 'Dispute context', 'tag.out-of-network': 'Network check', 'tag.math': 'Balance check',

  // Practice bill composer
  'compose.title': 'Add a line', 'compose.service': 'Service', 'compose.search': 'Code or name', 'compose.codes': 'Services',
  'compose.charge': 'Charge per line', 'compose.units': 'Units', 'compose.day': 'Service date', 'compose.network': 'Network',
  'compose.facility': 'Hospital facility fee', 'compose.twice': 'Bill it twice', 'compose.add': 'Add line',
  'compose.undo': 'Undo', 'compose.blank': 'Start blank', 'compose.plant': 'Plant a classic error',
  'compose.rate': 'Medicare {rate} per unit', 'compose.rateMultiple': 'Medicare {rate} per unit. This charge is {multiple}.',
  'compose.noRate': 'No clinician rate in this schedule', 'compose.noRateShort': 'No rate', 'compose.nothing': 'No match in this practice list',
  'compose.edit': 'Edit', 'compose.close': 'Done', 'compose.remove': 'Remove', 'compose.duplicate': 'Duplicate line',
  'compose.editLine': 'Edit line {number}', 'compose.closeLine': 'Close line {number}', 'compose.removeLine': 'Remove line {number}',
  'compose.unitsLine': 'Units on line {number}', 'compose.chargeLine': 'Charge on line {number}',
  'compose.biller': 'Billed by', 'compose.place': 'Place', 'compose.modifier': 'Modifier', 'compose.evidence': 'Evidence on file', 'compose.none': 'None',
  'network.in': 'In-network', 'network.out': 'Out-of-network', 'network.self': 'Self-pay',
  'biller.provider': 'Clinician group', 'biller.lab': 'Laboratory', 'biller.imaging': 'Imaging center', 'biller.hospital': 'Hospital',
  'place.office': 'Office', 'place.facility': 'Hospital or ER',
  'evidence.none': 'No documentation shown', 'evidence.encounter': 'Separate encounter', 'evidence.site': 'Separate site or structure',
  'evidence.practitioner': 'Separate practitioner', 'evidence.nonoverlap': 'Distinct, nonoverlapping service', 'evidence.repeat-lab': 'Medically necessary repeat laboratory test',
  'plant.unbundled': 'Unbundled pair', 'plant.duplicate': 'Charged twice', 'plant.units': 'Too many units', 'plant.surprise': 'Surprise out-of-network',
  'status.caught': 'Caught', 'status.show': 'Show the flag',
  'status.cloned': 'Copied {name}. Change any line and every check runs again.', 'status.blank': 'Blank practice bill. Nothing is saved or sent.',
  'status.added': 'Line {number} added. {count} {flags}.', 'status.updated': 'Line {number} updated. {count} {flags}.',
  'status.removed': 'Line {number} removed. {count} {flags}.', 'status.undone': 'Last change undone. {count} {flags}.',
  'error.code': 'Choose a service from the list.', 'error.charge': 'Enter a charge from $0 to $1,000,000.',
  'error.units': 'Enter whole units from 1 to 500.', 'error.full': 'A practice bill holds up to 32 lines. Remove one first.',
  'error.total': 'A practice bill can total up to $1,000,000.', 'error.modifier': 'Choose either 26 or TC, with up to four modifiers.',
  'error.other': 'That change does not fit a practice bill.',

  // Fair target and charity care
  'fair.title': 'Fair target and charity care',
  'fair.size': 'Household size', 'fair.fewer': 'One person fewer', 'fair.more': 'One person more', 'fair.income': 'Annual household income', 'fair.slider': 'Annual household income, slider',
  'fair.region': 'Region', 'fair.percent': 'Fair target benchmark', 'fair.percentOf': '{percent}% of Medicare',
  'region.contiguous': 'Contiguous states and DC', 'region.contiguousShort': '48 states and DC', 'region.alaska': 'Alaska', 'region.hawaii': 'Hawaii',
  'fair.fpl': '{percent} of the 2026 poverty guideline', 'fair.fplOver': 'Just over {percent} of the 2026 poverty guideline',
  'fair.guideline': 'Guideline {guideline} for {people}', 'people.one': '1 person', 'people.other': '{count} people',
  'tier.full': 'Full charity care tier', 'tier.sliding': 'Sliding-scale discount tier', 'tier.negotiate': 'Benchmark negotiation tier',
  'tier.fullShort': 'Full charity care', 'tier.slidingShort': 'Sliding scale', 'tier.negotiateShort': 'Negotiate',
  'tier.fullText': 'Ask for the written policy and apply for a full write-off of the {balance} balance.',
  'tier.slidingText': 'Ask what discount the written policy gives on the {balance} balance at this income.',
  'tier.negotiateText': 'Lead with the fair target below, and still ask what discounts the written policy lists.',
  'fair.scale': 'Income as a percent of the 2026 poverty guideline',
  'fair.scaleValue': '{percent}, {tier}. For this household 200% is {full} and 400% is {sliding}.',
  'fair.badIncome': 'Enter an income from $0 to $1,000,000.',
  'fair.minusFlagged': 'Less flagged charges', 'fair.minusAbove': 'Less charges above {percent}% of Medicare',
  'fair.share': 'The patient owes {patient} of this bill. The same share of the savings is {share}.',
  'fair.coverage': '{compared} of {total} lines have a comparable Medicare clinician rate. The others come down only where a flag questions them.',
  'fair.include': 'Include 2026 FPL Financial Assistance request in Dispute Letter', 'fair.open': 'Open dispute letter',
  'fair.lines': 'How each line was priced', 'fair.line': 'Line', 'fair.billed': 'Billed', 'fair.rate': 'Medicare', 'fair.times': 'Multiple', 'fair.target': 'Fair target', 'fair.why': 'Why',
  'why.benchmark': 'Capped at {percent}% of Medicare', 'why.below': 'Already within {percent}% of Medicare', 'why.facility': 'Hospital facility fee, no clinician rate',
  'why.unlisted': 'No rate in this schedule', 'why.duplicate': 'Repeated charge', 'why.unbundled': 'Already in its paired code',
  'why.kept': 'Kept as billed', 'why.units': 'Units above the reference', 'why.estimate': 'Above the written estimate', 'why.network': 'Out-of-network, cut to {percent}% of Medicare',
  'fair.caveat': 'The 200% and 400% lines are examples. Each nonprofit hospital sets its own limits in a written financial assistance policy, and no federal law fixes a discount. Fair target figures come from clinician rates, not hospital prices, and are not an amount anyone owes.',

  // Classic line editor and exports
  'edit.title': 'Adjust fictional line items', 'edit.line': 'Line item', 'edit.apply': 'Apply edit', 'edit.reset': 'Reset bill', 'edit.charge': 'Charge',
  'edit.updated': 'Fictional {line} updated. Reported totals were kept for reconciliation.',
  'edit.invalid': 'Enter valid units and an amount in dollars with up to two decimal places, without commas.',
  'edit.restored': 'Restored the original fictional charges.',
  'export.title': 'Export and verify evidence', 'export.csv': 'Export CSV', 'export.json': 'Export audit bundle', 'export.md': 'Summary card (.md)', 'export.card': 'Summary card (.json)',
  'export.seal': 'Seal a share summary', 'export.verify': 'Verify a saved audit bundle', 'export.link': 'Share link', 'export.key': 'Share key',
  'export.caption': 'Send the link and the key by different routes. The sealed summary carries the original fictional fixture and locality only, never your edits.',
  'export.hashing': 'Bundle hashing needs HTTPS or localhost.', 'export.jsonDone': 'Audit JSON downloaded. The digest checks integrity, not who created the file.',
  'export.jsonFailed': 'Could not build a bundle. Try again in a secure browser.', 'export.replayNeeds': 'Bundle replay needs HTTPS or localhost.',
  'export.tooBig': 'Choose a fictional audit JSON file under 128 KiB.', 'export.matched': 'Replay matched. SHA-256 verified. {count} items to review.',
  'export.mismatch': '{reason}', 'export.unreadable': 'The file could not be read.', 'export.sealNeeds': 'Sealing needs HTTPS or localhost.',
  'export.sealed': 'Link sealed. Share the random key separately. Custom line edits stay out of the summary.', 'export.sealFailed': 'Could not seal a summary.',
  'export.csvDone': 'Fictional audit ledger downloaded.', 'export.mdDone': 'Markdown summary card downloaded.', 'export.cardDone': 'JSON summary card downloaded.',
  'export.practice': 'A sealed link carries one of the four built-in cases. Export this practice bill as an audit bundle instead.',
  'share.title': 'Open a fictional summary', 'share.key': 'Separate share key', 'share.open': 'Open summary', 'share.dismiss': 'Dismiss',
  'share.needs': 'Opening a summary needs HTTPS or localhost.', 'share.failed': 'Could not open this fictional summary. Check the link, key and rule version.', 'share.opened': 'Fictional summary opened.',

  // Letter
  'letter.title': 'Dispute letter builder', 'letter.strong': 'Educational template, not legal or medical advice.',
  'letter.rest': 'This letter is generated deterministically from the charges ticked on the current fictional bill. Review and edit it before sending anything, and never include real personal health information.',
  'letter.copy': 'Copy letter', 'letter.download': 'Download letter (.txt)', 'letter.print': 'Print letter', 'letter.reset': 'Reset to generated', 'letter.output': 'Generated dispute letter, editable',
  'letter.copied': 'Letter copied to the clipboard.', 'letter.blocked': 'Clipboard blocked by the browser. Select the letter text and copy it manually.',
  'letter.downloaded': 'Letter downloaded as a text file.', 'letter.printing': 'Print dialog opened for the letter.', 'letter.restored': 'Letter reset to the generated text.',
  'letter.added': 'Financial assistance request added at {percent} of the poverty guideline.', 'letter.removed': 'Financial assistance request removed.',
  'letter.refreshed': 'Financial assistance request updated. Your other edits stay as you wrote them.',
  'letter.kept': 'You edited the financial assistance request, so it stays as you wrote it. Reset to generated to use the new figures.',
  'letter.carried': 'Letter updated to match the bill. What you typed is still here.',
  'letter.stale': 'The bill changed. A part you rewrote stays as you wrote it. Reset to generated to use the new figures.',

  // Reference
  'ref.title': 'Medicare reference', 'ref.code': 'Procedure code', 'ref.setting': 'Service setting', 'ref.component': 'Component',
  'ref.office': 'Office/non-facility', 'ref.facility': 'Facility professional', 'ref.base': 'Global (base)', 'ref.professional': 'Professional (26)', 'ref.technical': 'Technical (TC)',
  'ref.none': 'No reference for this selection', 'ref.notListed': 'This release has no separately priced row for the selected code and component in this catalog. Many lab services are priced under a different schedule.',
  'ref.notApplicable': 'CMS marks this setting as not applicable for this component. Select an applicable setting or component.',
  'ref.table': 'Geographically adjusted relative value components', 'ref.amount': 'Illustrative amount per unit', 'ref.work': 'Work', 'ref.practice': 'Practice expense', 'ref.malpractice': 'Malpractice',
  'ref.product': 'Product', 'ref.place': '{place} / MAC and locality {mac}', 'ref.math': 'Sum of product rows multiplied by {conversion}, then rounded once to cents. October 2026 CMS RVU26D, non-QP conversion factor.',
  'ref.caveat': 'Clinician rates only. These figures are not a hospital price, an insurer allowance or an amount you owe. Where CMS marks a row NA for a setting, the technical and global components do not apply there.',
  'ref.assistance': 'Financial assistance', 'ref.income': 'Annual income',
  'ref.fpl': '{percent} of FPL', 'ref.fplText': '2026 guideline {guideline} for this household. {hint} Ask the hospital about its own criteria.',
  'ref.below200': 'At or below the example 200% threshold.', 'ref.below400': 'Between the example 200% and 400% thresholds.', 'ref.above400': 'Above the example 400% threshold.',
  'ref.fplInvalid': 'Enter a household size of 1 to 50 and a fictional annual income up to $1,000,000, without commas.',
  'ref.assistanceCaveat': 'Assistance rules are hospital-specific. IRS section 501(r) requires covered nonprofit hospitals to publish a financial assistance policy, but no federal law fixes a required discount percentage. Read the policy of the hospital that billed you.',
  'ref.sources': 'Sources', 'source.mpfs': 'CMS October 2026 relative value files', 'source.ptp': 'CMS NCCI PTP edits overview', 'source.ncciLab': 'CMS NCCI laboratory policy examples',
  'source.ncciSurgery': 'CMS surgical modifier example', 'source.modifiers': 'CMS NCCI modifier guidance', 'source.mue': 'CMS Medicare practitioner MUE tables',
  'source.ppdr': 'CMS self-pay dispute guidance', 'source.nsa': 'CMS No Surprises Act overview', 'source.fpl': '2026 HHS poverty guidelines', 'source.irs': 'IRS financial assistance policy',
  'sheet.label': 'Dispute worksheet', 'sheet.language': 'Worksheet language', 'sheet.print': 'Print worksheet',

  // Guided tour
  'tour.count': 'Step {step} of {total}', 'tour.back': 'Back', 'tour.next': 'Next', 'tour.finish': 'Finish', 'tour.skip': 'Skip tour',

  // What's new
  'new.title': 'What changed since kickoff', 'new.before': 'Kickoff 2642c04', 'new.after': 'Now', 'new.area': 'What you can do', 'new.try': 'Try it', 'new.close': 'Close', 'new.run': 'Run the checks',
  'new.bill.area': 'Pick a bill', 'new.bill.before': 'Three fixed cases, with small edits to one line at a time', 'new.bill.after': 'Four cases, plus any bill you build or copy, line by line',
  'new.error.area': 'See a rule fire', 'new.error.before': 'Read the flags already on a case', 'new.error.after': 'Plant one of four classic errors and see it caught at once',
  'new.fair.area': 'Know what to ask for', 'new.fair.before': 'A poverty guideline screener on its own page', 'new.fair.after': 'A live total to question, line by line, and the charity care tier for the household',
  'new.letter.area': 'Send something', 'new.letter.before': 'A draft inside the AI Lab', 'new.letter.after': 'An editable letter with the exact figures and an assistance request',
  'new.network.area': 'Surprise bills', 'new.network.before': 'No out-of-network check', 'new.network.after': 'Out-of-network charges flagged under the No Surprises Act',
  'new.language.area': 'Read it in Spanish', 'new.language.before': 'The worksheet and the lab', 'new.language.after': 'The whole workbench, except the AI Lab and the letter itself',
  'new.passed': '{passed} of {total} checks passed just now, in this browser.', 'new.pass': 'Pass', 'new.fail': 'Fail',
  'check.clone': 'A copy of each case audits exactly like the original', 'check.plant': 'Each planted error raises exactly one new flag on the clean bill',
  'check.remove': 'Removing the planted lines clears the flag', 'check.cents': 'Billed equals flagged plus above plus fair target, to the cent, on every case',
  'check.fpl': 'Three people on $40,000 is 146.4% of the 2026 guideline', 'check.letter': 'The letter carries that percent and the fair target total',
  'check.ask': 'Unticking a line lowers the total by exactly that line', 'check.private': 'Nothing on this page was loaded from another site',
};

const es = {
  'skip': 'Ir al área de trabajo',
  'nav.label': 'Área de trabajo', 'nav.audit': 'Revisión', 'nav.reference': 'Referencia', 'nav.worksheet': 'Hoja',
  'nav.letter': 'Carta', 'nav.lab': 'Lab', 'nav.reasoning': 'Lab IA', 'nav.language': 'Idioma',
  'safety.strong': 'Solo datos ficticios.', 'safety.rest': 'Nunca escriba información médica real (PHI), números de Seguro Social ni números de cuenta.',
  'hero.label': 'Comience aquí',
  'hero.problem': 'Una factura médica puede cuadrar y aun así estar mal. Ponga un error y vea cómo ClearBill lo detecta.',
  'hero.plant': 'Poner un error de facturación', 'hero.tour': 'Ver el recorrido de 60 segundos', 'hero.new': 'Novedades de la v2',
  'judge.run': 'Muéstreme', 'judge.stop': 'Detener', 'judge.title': 'Dos facturas, las mismas comprobaciones',
  'judge.scope': 'La visita ficticia a urgencias junto a una factura sin errores. Su factura actual y sus cambios no se modifican.',
  'judge.checking': 'Revisando la visita a urgencias con el motor real...',
  'judge.er': 'Urgencias revisada. Ahora la factura sin errores...',
  'judge.done': 'Las alertas son preguntas, no errores ni ahorros confirmados. Cero alertas no prueba que una factura esté correcta.',
  'judge.stopped': 'La demo se detuvo antes de terminar. Ejecútela otra vez para ver la comparación completa.',
  'judge.failed': 'La comparación no terminó. Inténtelo de nuevo.',
  'judge.result': '{flags} alertas por revisar; {matched} de {total} comprobaciones de saldo coinciden.',
  'rail.label': 'Casos ficticios', 'rail.title': 'Elija una factura', 'rail.locality': 'Localidad de Medicare', 'rail.place': 'Referencia {letter}',
  'rail.practice': 'Factura de práctica', 'rail.practiceNew': 'Empiece en blanco y arme la suya', 'rail.practiceOpen': 'Su propia factura, cargo por cargo',
  'rail.note': 'Todos los casos son inventados. Las tarifas vienen de una versión fija de Medicare: valores relativos RVU26D, reglas NCCI seleccionadas y guías de pobreza de 2026. Edición clearbill-2026q4-v2.',
  'offline.preparing': 'Preparando el acceso sin conexión', 'offline.ready': 'Listo sin conexión',
  'offline.insecure': 'El modo sin conexión necesita HTTPS o localhost', 'offline.failed': 'No se pudo preparar el modo sin conexión',
  'foot': 'ClearBill es una herramienta de práctica con facturas ficticias. No es asesoría médica, legal ni de facturación, y nada de lo que escriba sale de este navegador.',

  'case.customize': 'Personalizar esta factura', 'case.jump': 'Ir a los hallazgos ({count} {flags})', 'flag.one': 'alerta', 'flag.other': 'alertas',
  'meter.ask': 'por cuestionar', 'meter.of': 'de {billed} facturados', 'meter.now': '{savings} por cuestionar de {billed} facturados.',
  'meter.title': 'Ahorro estimado que puede disputar', 'meter.adjust': 'Ajustar el monto justo',
  'meter.billed': 'Total facturado', 'meter.flagged': 'Cargos con alerta', 'meter.above': 'Por encima del {percent}% de Medicare', 'meter.target': 'Monto justo total',
  'meter.summary': 'Facturado {billed}. Con alerta {flagged}. Por encima de la referencia {above}. Monto justo {target}.',

  'bill.title': 'Factura detallada', 'bill.table': 'Factura detallada y referencias ilustrativas de Medicare',
  'bill.service': 'Servicio y facturador', 'bill.units': 'Unid.', 'bill.charged': 'Cargo', 'bill.ref': 'Ref. PFS', 'bill.actions': 'Cambiar',
  'bill.askHead': 'Duda', 'bill.ask': 'Cuestionar {amount} del cargo {number}',
  'bill.none': 'N/D', 'bill.comparison': 'Ilustración de la tarifa profesional, no del cargo del hospital',
  'bill.multiple': '{multiple} la tarifa profesional de Medicare',
  'bill.note': '* Ilustración de la tarifa profesional de Medicare. No es un cargo de hospital, un monto permitido por un plan privado ni una estimación de ahorro. N/D significa que esta tabla no tiene tarifa para ese cargo.',
  'bill.empty': 'Aún no hay cargos. Agregue un servicio o ponga un error clásico para ver una alerta.', 'bill.nodate': 'Sin fecha de servicio',
  'eob.title': 'Explicación de beneficios', 'eob.selfpay': 'Resumen de la factura',
  'eob.billed': 'Cargos facturados', 'eob.adjustment': 'Ajuste por contrato', 'eob.selfAdjustment': 'Ajuste por pago propio', 'eob.allowed': 'Permitido por el plan o el facturador',
  'eob.insurer': 'Pagado por el plan', 'eob.deductible': 'Deducible', 'eob.coinsurance': 'Coseguro', 'eob.copay': 'Copago', 'eob.patient': 'Responsabilidad del paciente',
  'eob.balances': '{matched} de {total} comprobaciones de saldo coinciden.',
  'eob.estimate': 'Estimación escrita {estimate}. Diferencia del mismo facturador {gap}. Umbral {threshold}.',
  'eob.estimateDays': 'Estimación escrita {estimate}. Diferencia del mismo facturador {gap}. Umbral {threshold}; la factura inicial tenía {days} días al revisarla.',
  'eob.noEstimate': 'No hay una estimación y una fecha de servicio únicas para este facturador.',

  'find.title': 'Hallazgos de la revisión', 'find.count': '{count} puntos por revisar',
  'find.clean': 'Sin alertas en este ejemplo', 'find.cleanText': 'Las cuatro comprobaciones de saldo coinciden, y las reglas de códigos y de duplicados no encontraron nada que revisar. Esto no prueba que la factura esté correcta.',
  'find.blank': 'Aún no hay nada que revisar', 'find.blankText': 'Todas las reglas se ejecutan de nuevo en cuanto agrega, cambia o quita un cargo.',
  'find.note': 'Una alerta es una pregunta que hacer, no una negación ni una prueba de error.',
  'find.goto': 'Ir al cargo {number} de la factura', 'find.source': 'Fuente de CMS', 'find.left': 'Fuera de su carta',
  'find.worksheet': 'Abrir la hoja de disputa', 'find.letter': 'Crear la carta de disputa',
  'tag.exact-duplicate': 'Duplicado', 'tag.near-duplicate': 'Similitud', 'tag.ptp-pair-review': 'Par de códigos', 'tag.ptp-no-exception': 'Par de códigos',
  'tag.ptp-modifier-unverified': 'Modificador', 'tag.ptp-documented-review': 'Documentación', 'tag.mue-units': 'Límite de unidades',
  'tag.gfe-threshold': 'Estimación', 'tag.gfe-context': 'Contexto de la disputa', 'tag.out-of-network': 'Red del plan', 'tag.math': 'Comprobación de saldo',

  'compose.title': 'Agregar un cargo', 'compose.service': 'Servicio', 'compose.search': 'Código o nombre', 'compose.codes': 'Servicios',
  'compose.charge': 'Cargo por línea', 'compose.units': 'Unidades', 'compose.day': 'Fecha de servicio', 'compose.network': 'Red',
  'compose.facility': 'Cargo del hospital', 'compose.twice': 'Cobrar dos veces', 'compose.add': 'Agregar cargo',
  'compose.undo': 'Deshacer', 'compose.blank': 'Empezar en blanco', 'compose.plant': 'Poner un error clásico',
  'compose.rate': 'Medicare {rate} por unidad', 'compose.rateMultiple': 'Medicare {rate} por unidad. Este cargo es {multiple}.',
  'compose.noRate': 'Sin tarifa profesional en esta tabla', 'compose.noRateShort': 'Sin tarifa', 'compose.nothing': 'No aparece en esta lista de práctica',
  'compose.edit': 'Editar', 'compose.close': 'Listo', 'compose.remove': 'Quitar', 'compose.duplicate': 'Duplicar cargo',
  'compose.editLine': 'Editar el cargo {number}', 'compose.closeLine': 'Cerrar el cargo {number}', 'compose.removeLine': 'Quitar el cargo {number}',
  'compose.unitsLine': 'Unidades del cargo {number}', 'compose.chargeLine': 'Monto del cargo {number}',
  'compose.biller': 'Facturado por', 'compose.place': 'Lugar', 'compose.modifier': 'Modificador', 'compose.evidence': 'Documentación', 'compose.none': 'Ninguno',
  'network.in': 'Dentro de la red', 'network.out': 'Fuera de la red', 'network.self': 'Pago propio',
  'biller.provider': 'Grupo médico', 'biller.lab': 'Laboratorio', 'biller.imaging': 'Centro de imágenes', 'biller.hospital': 'Hospital',
  'place.office': 'Consultorio', 'place.facility': 'Hospital o urgencias',
  'evidence.none': 'Sin documentación', 'evidence.encounter': 'Consulta separada', 'evidence.site': 'Sitio o estructura separada',
  'evidence.practitioner': 'Profesional distinto', 'evidence.nonoverlap': 'Servicio distinto que no se superpone', 'evidence.repeat-lab': 'Repetición de laboratorio médicamente necesaria',
  'plant.unbundled': 'Par cobrado por separado', 'plant.duplicate': 'Cobrado dos veces', 'plant.units': 'Demasiadas unidades', 'plant.surprise': 'Sorpresa fuera de la red',
  'status.caught': 'Detectado', 'status.show': 'Ver la alerta',
  'status.cloned': 'Copia de {name}. Cambie cualquier cargo y todas las reglas se ejecutan de nuevo.', 'status.blank': 'Factura de práctica en blanco. Nada se guarda ni se envía.',
  'status.added': 'Cargo {number} agregado. {count} {flags}.', 'status.updated': 'Cargo {number} actualizado. {count} {flags}.',
  'status.removed': 'Cargo {number} quitado. {count} {flags}.', 'status.undone': 'Último cambio deshecho. {count} {flags}.',
  'error.code': 'Elija un servicio de la lista.', 'error.charge': 'Escriba un cargo de $0 a $1,000,000.',
  'error.units': 'Escriba unidades enteras de 1 a 500.', 'error.full': 'Una factura de práctica admite hasta 32 cargos. Quite uno primero.',
  'error.total': 'Una factura de práctica puede sumar hasta $1,000,000.', 'error.modifier': 'Elija 26 o TC, con un máximo de cuatro modificadores.',
  'error.other': 'Ese cambio no cabe en una factura de práctica.',

  'fair.title': 'Monto justo y atención caritativa',
  'fair.size': 'Personas en el hogar', 'fair.fewer': 'Una persona menos', 'fair.more': 'Una persona más', 'fair.income': 'Ingreso anual del hogar', 'fair.slider': 'Ingreso anual del hogar, control deslizante',
  'fair.region': 'Región', 'fair.percent': 'Referencia para el monto justo', 'fair.percentOf': '{percent}% de Medicare',
  'region.contiguous': 'Estados contiguos y DC', 'region.contiguousShort': '48 estados y DC', 'region.alaska': 'Alaska', 'region.hawaii': 'Hawái',
  'fair.fpl': '{percent} de la guía de pobreza de 2026', 'fair.fplOver': 'Apenas por encima del {percent} de la guía de pobreza de 2026',
  'fair.guideline': 'Guía de {guideline} para {people}', 'people.one': '1 persona', 'people.other': '{count} personas',
  'tier.full': 'Nivel de atención caritativa completa', 'tier.sliding': 'Nivel de descuento gradual', 'tier.negotiate': 'Nivel de negociación con referencia',
  'tier.fullShort': 'Ayuda completa', 'tier.slidingShort': 'Descuento gradual', 'tier.negotiateShort': 'Negociar',
  'tier.fullText': 'Pida la política escrita y solicite que perdonen por completo el saldo de {balance}.',
  'tier.slidingText': 'Pregunte qué descuento da la política escrita sobre el saldo de {balance} con este ingreso.',
  'tier.negotiateText': 'Empiece con el monto justo de abajo y pregunte también qué descuentos incluye la política escrita.',
  'fair.scale': 'Ingreso como porcentaje de la guía de pobreza de 2026',
  'fair.scaleValue': '{percent}, {tier}. Para este hogar el 200% es {full} y el 400% es {sliding}.',
  'fair.badIncome': 'Escriba un ingreso de $0 a $1,000,000.',
  'fair.minusFlagged': 'Menos cargos con alerta', 'fair.minusAbove': 'Menos cargos por encima del {percent}% de Medicare',
  'fair.share': 'El paciente debe {patient} de esta factura. La misma proporción del ahorro es {share}.',
  'fair.coverage': '{compared} de {total} cargos tienen una tarifa profesional de Medicare comparable. Los demás solo bajan si una alerta los cuestiona.',
  'fair.include': 'Incluir en la carta de disputa la solicitud de ayuda económica con el FPL de 2026', 'fair.open': 'Abrir la carta de disputa',
  'fair.lines': 'Cómo se calculó cada cargo', 'fair.line': 'Cargo', 'fair.billed': 'Facturado', 'fair.rate': 'Medicare', 'fair.times': 'Veces', 'fair.target': 'Monto justo', 'fair.why': 'Motivo',
  'why.benchmark': 'Limitado al {percent}% de Medicare', 'why.below': 'Ya está dentro del {percent}% de Medicare', 'why.facility': 'Cargo de hospital, sin tarifa profesional',
  'why.unlisted': 'Sin tarifa en esta tabla', 'why.duplicate': 'Cargo repetido', 'why.unbundled': 'Ya incluido en su código principal',
  'why.kept': 'Se deja como se facturó', 'why.units': 'Unidades por encima de la referencia', 'why.estimate': 'Por encima de la estimación escrita', 'why.network': 'Fuera de la red, reducido al {percent}% de Medicare',
  'fair.caveat': 'Los límites de 200% y 400% son ejemplos. Cada hospital sin fines de lucro fija los suyos en una política escrita de ayuda económica, y ninguna ley federal fija un descuento. El monto justo se basa en tarifas profesionales, no en precios de hospital, y no es lo que nadie debe.',

  'edit.title': 'Ajustar cargos ficticios', 'edit.line': 'Cargo', 'edit.apply': 'Aplicar cambio', 'edit.reset': 'Restablecer factura', 'edit.charge': 'Monto',
  'edit.updated': 'Se actualizó {line} (ficticio). Los totales informados se mantuvieron para comprobar el saldo.',
  'edit.invalid': 'Escriba unidades válidas y un monto en dólares con hasta dos decimales, sin comas.',
  'edit.restored': 'Se restablecieron los cargos ficticios originales.',
  'export.title': 'Exportar y verificar la evidencia', 'export.csv': 'Exportar CSV', 'export.json': 'Exportar paquete de revisión', 'export.md': 'Tarjeta de resumen (.md)', 'export.card': 'Tarjeta de resumen (.json)',
  'export.seal': 'Sellar un resumen para compartir', 'export.verify': 'Verificar un paquete guardado', 'export.link': 'Enlace para compartir', 'export.key': 'Clave para compartir',
  'export.caption': 'Envíe el enlace y la clave por medios distintos. El resumen sellado solo lleva el caso ficticio original y la localidad, nunca sus cambios.',
  'export.hashing': 'El cálculo del paquete necesita HTTPS o localhost.', 'export.jsonDone': 'JSON de la revisión descargado. La huella comprueba la integridad, no quién creó el archivo.',
  'export.jsonFailed': 'No se pudo crear el paquete. Inténtelo en un navegador seguro.', 'export.replayNeeds': 'Verificar el paquete necesita HTTPS o localhost.',
  'export.tooBig': 'Elija un archivo JSON ficticio de menos de 128 KiB.', 'export.matched': 'La verificación coincide. SHA-256 comprobado. {count} puntos por revisar.',
  'export.mismatch': 'La verificación no coincide. Detalle en inglés: {reason}', 'export.unreadable': 'No se pudo leer el archivo.', 'export.sealNeeds': 'Sellar necesita HTTPS o localhost.',
  'export.sealed': 'Enlace sellado. Comparta la clave aleatoria por separado. Sus cambios no se incluyen en el resumen.', 'export.sealFailed': 'No se pudo sellar el resumen.',
  'export.csvDone': 'Registro ficticio descargado.', 'export.mdDone': 'Tarjeta de resumen en Markdown descargada.', 'export.cardDone': 'Tarjeta de resumen en JSON descargada.',
  'export.practice': 'Un enlace sellado lleva uno de los cuatro casos incluidos. Exporte esta factura de práctica como paquete de revisión.',
  'share.title': 'Abrir un resumen ficticio', 'share.key': 'Clave recibida por separado', 'share.open': 'Abrir resumen', 'share.dismiss': 'Descartar',
  'share.needs': 'Abrir un resumen necesita HTTPS o localhost.', 'share.failed': 'No se pudo abrir este resumen ficticio. Revise el enlace, la clave y la versión de las reglas.', 'share.opened': 'Resumen ficticio abierto.',

  'letter.title': 'Carta de disputa', 'letter.strong': 'Plantilla educativa, no es asesoría legal ni médica.',
  'letter.rest': 'La carta se genera siempre igual a partir de los cargos marcados en la factura ficticia actual, y está en inglés porque va dirigida a la oficina de facturación. Revísela y edítela antes de enviar algo, y nunca incluya información médica real.',
  'letter.copy': 'Copiar la carta', 'letter.download': 'Descargar la carta (.txt)', 'letter.print': 'Imprimir la carta', 'letter.reset': 'Volver al texto generado', 'letter.output': 'Carta de disputa generada, editable',
  'letter.copied': 'Carta copiada al portapapeles.', 'letter.blocked': 'El navegador bloqueó el portapapeles. Seleccione el texto y cópielo a mano.',
  'letter.downloaded': 'Carta descargada como archivo de texto.', 'letter.printing': 'Se abrió el cuadro de impresión de la carta.', 'letter.restored': 'La carta volvió al texto generado.',
  'letter.added': 'Se agregó la solicitud de ayuda económica con {percent} de la guía de pobreza.', 'letter.removed': 'Se quitó la solicitud de ayuda económica.',
  'letter.refreshed': 'Se actualizó la solicitud de ayuda económica. Sus otros cambios siguen como los escribió.',
  'letter.kept': 'Usted editó la solicitud de ayuda económica, así que se queda como la escribió. Vuelva al texto generado para usar las cifras nuevas.',
  'letter.carried': 'La carta se actualizó según la factura. Lo que usted escribió sigue aquí.',
  'letter.stale': 'La factura cambió. Una parte que usted reescribió se queda como la escribió. Vuelva al texto generado para usar las cifras nuevas.',

  'ref.title': 'Referencia de Medicare', 'ref.code': 'Código del procedimiento', 'ref.setting': 'Lugar del servicio', 'ref.component': 'Componente',
  'ref.office': 'Consultorio', 'ref.facility': 'Profesional en hospital', 'ref.base': 'Global (base)', 'ref.professional': 'Profesional (26)', 'ref.technical': 'Técnico (TC)',
  'ref.none': 'Sin referencia para esta selección', 'ref.notListed': 'Esta versión no tiene una tarifa separada para el código y el componente elegidos en este catálogo. Muchos servicios de laboratorio usan otra tabla de tarifas.',
  'ref.notApplicable': 'CMS marca este lugar como no aplicable para este componente. Elija otro lugar o componente.',
  'ref.table': 'Componentes de valor relativo con ajuste geográfico', 'ref.amount': 'Monto ilustrativo por unidad', 'ref.work': 'Trabajo', 'ref.practice': 'Gastos del consultorio', 'ref.malpractice': 'Responsabilidad profesional',
  'ref.product': 'Producto', 'ref.place': '{place} / MAC y localidad {mac}', 'ref.math': 'Suma de los productos multiplicada por {conversion} y redondeada una sola vez a centavos. CMS RVU26D de octubre de 2026, factor de conversión non-QP.',
  'ref.caveat': 'Solo tarifas profesionales. Estas cifras no son un precio de hospital, un monto permitido por un seguro ni lo que usted debe. Donde CMS marca NA para un lugar, los componentes técnico y global no se aplican.',
  'ref.assistance': 'Ayuda económica', 'ref.income': 'Ingreso anual',
  'ref.fpl': '{percent} del FPL', 'ref.fplText': 'Guía de 2026 de {guideline} para este hogar. {hint} Pregunte al hospital por sus propios criterios.',
  'ref.below200': 'En el umbral de ejemplo del 200% o por debajo.', 'ref.below400': 'Entre los umbrales de ejemplo del 200% y del 400%.', 'ref.above400': 'Por encima del umbral de ejemplo del 400%.',
  'ref.fplInvalid': 'Escriba de 1 a 50 personas y un ingreso anual ficticio de hasta $1,000,000, sin comas.',
  'ref.assistanceCaveat': 'Las reglas de ayuda dependen de cada hospital. La sección 501(r) del IRS exige que los hospitales sin fines de lucro cubiertos publiquen una política de ayuda económica, pero ninguna ley federal fija un porcentaje de descuento. Lea la política del hospital que le facturó.',
  'ref.sources': 'Fuentes', 'source.mpfs': 'Archivos de valor relativo de CMS, octubre de 2026', 'source.ptp': 'Resumen de las reglas PTP de NCCI, CMS', 'source.ncciLab': 'Ejemplos de laboratorio de la política NCCI, CMS',
  'source.ncciSurgery': 'Ejemplo de modificador quirúrgico, CMS', 'source.modifiers': 'Guía de modificadores NCCI, CMS', 'source.mue': 'Tablas MUE para profesionales, CMS',
  'source.ppdr': 'Guía de disputas para pago propio, CMS', 'source.nsa': 'Resumen de la ley No Surprises Act, CMS', 'source.fpl': 'Guías de pobreza de 2026 del HHS', 'source.irs': 'Política de ayuda económica, IRS',
  'sheet.label': 'Hoja de disputa', 'sheet.language': 'Idioma de la hoja', 'sheet.print': 'Imprimir la hoja',

  'tour.count': 'Paso {step} de {total}', 'tour.back': 'Atrás', 'tour.next': 'Siguiente', 'tour.finish': 'Terminar', 'tour.skip': 'Saltar el recorrido',

  'new.title': 'Qué cambió desde el inicio', 'new.before': 'Inicio 2642c04', 'new.after': 'Ahora', 'new.area': 'Lo que puede hacer', 'new.try': 'Probar', 'new.close': 'Cerrar', 'new.run': 'Ejecutar las comprobaciones',
  'new.bill.area': 'Elegir una factura', 'new.bill.before': 'Tres casos fijos, con pequeños cambios en un cargo a la vez', 'new.bill.after': 'Cuatro casos, más cualquier factura que arme o copie, cargo por cargo',
  'new.error.area': 'Ver una regla en acción', 'new.error.before': 'Leer las alertas que ya tenía un caso', 'new.error.after': 'Poner uno de cuatro errores clásicos y ver cómo se detecta al instante',
  'new.fair.area': 'Saber qué pedir', 'new.fair.before': 'Un cálculo de la guía de pobreza en su propia página', 'new.fair.after': 'Un total por cuestionar que cambia cargo por cargo, y el nivel de ayuda para el hogar',
  'new.letter.area': 'Enviar algo', 'new.letter.before': 'Un borrador dentro del Lab IA', 'new.letter.after': 'Una carta editable con las cifras exactas y una solicitud de ayuda',
  'new.network.area': 'Facturas sorpresa', 'new.network.before': 'Sin revisión de cargos fuera de la red', 'new.network.after': 'Alertas de cargos fuera de la red según la ley No Surprises Act',
  'new.language.area': 'Leerlo en español', 'new.language.before': 'La hoja y el laboratorio', 'new.language.after': 'Toda el área de trabajo, menos el Lab IA y la carta misma',
  'new.passed': '{passed} de {total} comprobaciones pasaron ahora mismo, en este navegador.', 'new.pass': 'Bien', 'new.fail': 'Falla',
  'check.clone': 'Una copia de cada caso se revisa exactamente igual que el original', 'check.plant': 'Cada error puesto genera exactamente una alerta nueva en la factura sin errores',
  'check.remove': 'Al quitar los cargos puestos, la alerta desaparece', 'check.cents': 'Lo facturado es igual a alertas más exceso más monto justo, al centavo, en cada caso',
  'check.fpl': 'Tres personas con $40,000 es 146.4% de la guía de 2026', 'check.letter': 'La carta lleva ese porcentaje y el monto justo total',
  'check.ask': 'Al desmarcar un cargo, el total baja exactamente lo de ese cargo', 'check.private': 'Nada en esta página se cargó desde otro sitio',
};

export const UI = Object.freeze({ en: Object.freeze(en), es: Object.freeze(es) });

export function translate(language, key, values = {}) {
  const template = UI[language][key];
  if (template === undefined) throw new RangeError(`No ${language} copy for ${key}`);
  return template.replace(/\{(\w+)\}/g, (_, name) => {
    if (values[name] === undefined) throw new RangeError(`Missing ${name} for ${key}`);
    return String(values[name]);
  });
}

const casesEs = Object.freeze({
  'demo-er': ['Visita a urgencias', 'Laboratorios cobrados por separado y cargos duplicados', 'Atención de urgencias'],
  'demo-imaging': ['Estudio de imagen ambulatorio', 'Pago propio por encima de su estimación escrita', 'Imagen programada'],
  'demo-clean': ['Consulta de seguimiento', 'Factura detallada sin errores, como control', 'Atención en consultorio'],
  'demo-surprise': ['Urgencias e imagen fuera de red', 'Cargo de hospital duplicado, par cobrado por separado y cargo sorpresa fuera de la red', 'Atención de urgencias'],
});
const wordsEs = Object.freeze({
  'Emergency care': 'Atención de urgencias', 'Scheduled or office care': 'Atención programada o en consultorio',
  'Insured EOB': 'Con seguro, EOB', 'Self-pay bill': 'Factura de pago propio',
});

export function caseText(id, language = 'en') {
  const { name, detail } = CASES[id];
  return language === 'es' ? { name: casesEs[id][0], detail: casesEs[id][1] } : { name, detail };
}

// Setting and coverage words under the title. `info` comes from caseInfo, which already knows practice bills.
export function caseMeta(id, info, language = 'en') {
  if (language !== 'es') return [info.setting, info.coverage];
  return [casesEs[id]?.[2] ?? wordsEs[info.setting], wordsEs[info.coverage]];
}

export const localityName = (key, language = 'en') => (language === 'es'
  ? LOCALITIES[key].name.replace('Reference locality', 'Localidad de referencia') : LOCALITIES[key].name);

const pairEs = Object.freeze({
  'ptp-no-exception': 'El indicador publicado no permite una excepción con modificador.',
  'ptp-modifier-unverified': 'Hay un modificador, pero la documentación ficticia no respalda la distinción indicada.',
  'ptp-pair-review': 'No se muestra un modificador de servicio distinto. Pregunte si el componente ya estaba incluido.',
  'ptp-documented-review': 'Hay un modificador y documentación ficticia que coinciden. Pida al facturador que confirme si se aplica; esto no decide ningún pago.',
});
const mathEs = Object.freeze({
  'line-total': 'Suma de los cargos frente al total facturado', 'allowed-total': 'Facturado menos ajuste frente a lo permitido',
  'patient-total': 'Deducible, coseguro y copago frente a la parte del paciente', 'payer-total': 'Pago del plan más parte del paciente frente a lo permitido',
});

// What a finding says on screen. English is the engine's own text, untouched.
export function findingText(item, snapshot, report, language = 'en') {
  if (language !== 'es') return { title: item.title, detail: item.detail };
  const lines = item.lineIds.map(id => snapshot.lines.find(line => line.id === id));
  const [first] = lines;
  const last = lines.at(-1);
  if (item.kind === 'exact-duplicate') {
    return { title: 'Cargo repetido', detail: `${lines.length} cargos idénticos del código ${first.code} por ${usd(first.billed)} en la misma fecha y del mismo facturador. Pregunte si el servicio se cobró más de una vez.` };
  }
  if (item.kind === 'near-duplicate') {
    return { title: 'Cargos parecidos el mismo día', detail: `Mismo facturador, código ${first.code}, unidades y modificadores. Los precios difieren como máximo en un 5% del cargo menor y en $25. Compare con lo que realmente se hizo.` };
  }
  if (item.kind.startsWith('ptp-')) {
    return {
      title: item.kind === 'ptp-documented-review' ? 'Hay documentación del modificador' : 'Posible cobro por separado',
      detail: `${first.code} es la columna uno y ${last.code} es la columna dos. ${pairEs[item.kind]}`,
    };
  }
  if (item.kind === 'mue-units') {
    const [limit, mai] = CATALOG[first.code].mue;
    const basis = mai === 1 ? 'por cargo' : mai === 2 ? 'por día, según la política' : 'por día, según criterio clínico';
    return { title: 'Unidades por encima de la referencia', detail: `${first.code} tiene ${lines.reduce((sum, line) => sum + line.units, 0)} unidades y la referencia es ${limit} ${basis} (MAI ${mai}). Pida al facturador que explique las unidades.` };
  }
  if (item.kind === 'out-of-network') {
    return { title: 'Posible cargo sorpresa fuera de la red', detail: `${entitiesEs[first.entity]} cobró ${usd(first.billed)} por ${first.code} el ${first.day}. Pregunte al plan si la ley federal No Surprises Act limita el saldo fuera de la red por este servicio, y pida por escrito la tarifa dentro de la red.` };
  }
  if (item.kind === 'gfe-threshold') {
    return { title: 'Por encima de la estimación de pago propio', detail: `El mismo facturador cobró ${usd(report.estimate.gap)} más que la estimación escrita. Eso alcanza el umbral de $400. La factura inicial tenía ${report.estimate.elapsed} días en la fecha ficticia de revisión. Verifique los demás requisitos de CMS.` };
  }
  if (item.kind === 'gfe-context') {
    return { title: 'Verifique el plazo y los requisitos de la disputa', detail: `La diferencia del mismo facturador es ${usd(report.estimate.gap)}. En esta revisión no se cumplió el plazo o un requisito. Pregunte al facturador por las opciones de corrección.` };
  }
  const row = report.balances.find(balance => `math-${balance.key}` === item.kind);
  const label = row.label.includes('self-pay') ? 'El pago del plan y los costos compartidos deben ser cero en una factura de pago propio' : mathEs[row.key];
  return { title: 'Los montos no cuadran', detail: `${label}. Calculado ${usd(row.computed)}, informado ${usd(row.reported)}.` };
}
