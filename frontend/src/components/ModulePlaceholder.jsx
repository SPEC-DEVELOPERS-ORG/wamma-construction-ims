export default function ModulePlaceholder({ title, description }) {
  return (
    <section className="wcims-card wcims-stack-md">
      <div className="wcims-section-head">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
    </section>
  );
}
