export function shuffleArray<T>(items: readonly T[]) : T[]{
    const shuffledArray = [...items];
    const n = shuffledArray.length - 1;

    for (let i = n ; i > 0 ; i-- ){
        const j = Math.floor(Math.random() * (i+1));
        [shuffledArray[i], shuffledArray[j]] = [shuffledArray[j], shuffledArray[i]]
    }

    return shuffledArray
}