
export function getDroneFrequency(index, totalDrones) {
    // Base frequency range: 100Hz to 400Hz
    // Use a slight detuning to create a "beating" swarm effect
    const baseFreq = 120;
    const range = 200;

    // Linear distribution + some randomness or non-linearity could be cool
    // For now, let's do a simple harmonic spread
    return baseFreq + (index / totalDrones) * range + (Math.random() * 10);
}
