function ModulePlaceholder({ title, description }) {
  return (
    <div className="dashboard-panel">
      <h2 className="dash-panel-title">{title}</h2>
      <p className="dash-panel-subtitle">{description}</p>
    </div>
  );
}

export default ModulePlaceholder;
