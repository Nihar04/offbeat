import "../styles/frequency-orb.css";

export default function FrequencyOrb() {
  return (
    <div className="frequency-orb" aria-hidden="true">
      <div className="orb-glow" />

      {Array.from({ length: 20 }, (_, index) => (
        <div
          key={index}
          className="orb-ring"
          style={{
            width: `${38 + index * 3}%`,
            height: `${38 + index * 3}%`,
            transform: `rotate(${index * 13}deg) scaleY(0.65)`,
            borderColor: index % 3 === 0 ? "#c6ff48" : "#9875ff",
            opacity: 0.25 + index * 0.025,
          }}
        />
      ))}

      <div className="orb-core" />

      <span className="orb-label">FREQUENCY_001</span>
    </div>
  );
}
