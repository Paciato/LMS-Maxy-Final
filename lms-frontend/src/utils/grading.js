export function getGradeInfo(numericScore) {
    const n = Number(numericScore);
    if (numericScore === '' || numericScore === null || numericScore === undefined || isNaN(n)) {
        return { letter: '', description: '' };
    }
    if (n >= 85) return { letter: 'A', description: 'Sangat Kompeten' };
    if (n >= 70) return { letter: 'B', description: 'Kompeten' };
    if (n >= 55) return { letter: 'C', description: 'Kompeten' };
    if (n >= 40) return { letter: 'D', description: 'Tidak Kompeten' };
    return { letter: 'E', description: 'Tidak Kompeten' };
}

export const GRADE_THRESHOLDS = [
    { min: 85, max: 100, letter: 'A', description: 'Sangat Kompeten' },
    { min: 70, max: 84,  letter: 'B', description: 'Kompeten' },
    { min: 55, max: 69,  letter: 'C', description: 'Kompeten' },
    { min: 40, max: 54,  letter: 'D', description: 'Tidak Kompeten' },
    { min: 0,  max: 39,  letter: 'E', description: 'Tidak Kompeten' },
];
