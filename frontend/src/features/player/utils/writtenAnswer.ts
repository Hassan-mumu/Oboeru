// TODO 2 — Normalisation et comparaison des réponses écrites
// 1) `normalizeAnswer(value: string): string`
//    - Nettoie une chaîne pour la comparaison :
//      * `.trim()` (espaces début/fin)
//      * `.replace(/\s+/g, " ")` (espaces multiples fusionnés en un seul)
//      * `.normalize("NFD").replace(/[\u0300-\u036f]/g, "")`
//        (supprime uniquement les accents latins combinants, sans toucher aux dakuten japonais \u3099/\u309A)
//      * `.toLowerCase()`
//
export function normalizeAnswer(value: string) : string {

    return value.trim()
            .replace(/\s+/g, " ")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
}

// 2) `extractAcceptedAnswers(expected: string): string[]`
//    - Si `expected` est vide après trim, retourner `[]`.
//    - Gère le cas des furigana entre parenthèses (ex. `"猫(ねこ)"` ou `"駅（えき）"` avec parenthèses
//      latines `(...)` ou japonaises `（...）`) :
//      * Forme complète : `expected`
//      * Forme sans parenthèses : `expected.replace(/\s*[(\（][^)\）]*[)\）]/g, "")` (ex. `"猫"`)
//      * Contenu uniquement des parenthèses si présent (ex. `"ねこ"`) :
//        si on trouve un match sur `/[(\（]([^)\）]+)[)\）]/`, extraire le groupe 1.
//    - Normaliser chaque variante avec `normalizeAnswer`, filtrer les chaînes vides,
//      et dédupliquer avec `Array.from(new Set(...))`.

export function extractAcceptedAnswers(expected: string): string[] {

    if(expected.trim() === ""){return [];}
    const withoutParenthesis = expected.replace(/\s*[(（][^)）]*[)）]/g, "")
    const match = expected.match(/[(（]([^)）]+)[)）]/)
    const variant : string[] = [expected, withoutParenthesis]
    if (match){variant.push(match[1])}
    
    const cleanedVariant = variant.map(normalizeAnswer).filter((v) => v !== "")
    return Array.from(new Set(cleanedVariant))
}   

// 3) `compareWrittenAnswer(userInput: string, expected: string): boolean`
//    - Normaliser `userInput` via `normalizeAnswer`.
//    - Si vide -> retourner `false` (champ vide toujours faux).
//    - Récupérer les réponses acceptées via `extractAcceptedAnswers(expected)`.
//    - Retourner `true` si la saisie normalisée fait partie des réponses acceptées.

export function compareWrittenAnswer(userInput: string, expected: string): boolean {

    const normalizedInput = normalizeAnswer(userInput)
    if (!normalizedInput){return false}
    const acceptedAnswer = extractAcceptedAnswers(expected)
    return acceptedAnswer.includes(normalizedInput)
}