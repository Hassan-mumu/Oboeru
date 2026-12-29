export function normalizeAnswer(value: string) : string {

    return value.trim()
            .replace(/\s+/g, " ")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .normalize("NFC")
            .toLowerCase()
}

export function extractAcceptedAnswers(expected: string): string[] {

    if(expected.trim() === ""){return [];}
    const withoutParenthesis = expected.replace(/\s*[(（][^)）]*[)）]/g, "")
    const match = expected.match(/[(（]([^)）]+)[)）]/)
    const variant : string[] = [expected, withoutParenthesis]
    if (match){variant.push(match[1])}
    
    const cleanedVariant = variant.map(normalizeAnswer).filter((v) => v !== "")
    return Array.from(new Set(cleanedVariant))
}   

export function compareWrittenAnswer(userInput: string, expected: string): boolean {

    const normalizedInput = normalizeAnswer(userInput)
    if (!normalizedInput){return false}
    const acceptedAnswer = extractAcceptedAnswers(expected)
    return acceptedAnswer.includes(normalizedInput)
}