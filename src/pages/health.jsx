import React, { useState } from 'react';
import './Health.css';

export default function Health() {
  const [healthRecords, setHealthRecords] = useState([
    {
      id: 1,
      title: "Immunization Records",
      category: "Pediatric & Adult",
      member: "Leo",
      lastUpdated: "Oct 12, 2025",
      badgeText: "Up to Date",
      badgeType: "info"
    },
    {
      id: 2,
      title: "Prescription Care Plan",
      category: "Pharmacy & Refills",
      member: "Lee",
      lastUpdated: "2 days ago",
      badgeText: "Refill Due Soon",
      badgeType: "warning"
    },
    {
      id: 3,
      title: "Annual Physical Exam",
      category: "General Medical",
      member: "Sarah",
      lastUpdated: "Jan 15, 2026",
      badgeText: "Verified",
      badgeType: "success"
    }
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [category, setCategory] = useState('');
  const [statusTag, setStatusTag] = useState('info');

  const handleAddMedicalDetail = (e) => {
    e.preventDefault();
    if (!docTitle || !memberName) return;

    let badgeLabel = 'Info';
    if (statusTag === 'success') badgeLabel = 'Verified';
    if (statusTag === 'warning') badgeLabel = 'Attention Required';
    if (statusTag === 'info') badgeLabel = 'Active Record';

    const newRecord = {
      id: Date.now(),
      title: docTitle,
      category: category || 'General Health',
      member: memberName,
      lastUpdated: 'Just now',
      badgeText: badgeLabel,
      badgeType: statusTag
    };

    setHealthRecords([newRecord, ...healthRecords]);
    
    // Reset form
    setMemberName('');
    setDocTitle('');
    setCategory('');
    setStatusTag('info');
    setIsModalOpen(false);
  };

  return (
    <div className="health-canvas">
      <div className="health-container">
        
        <header className="health-header">
          <div>
            <h1 className="health-heading">Family Health Vault</h1>
            <p className="health-subheading">
              Manage medical records, prescriptions, and health details for all family members.
            </p>
          </div>
          <button className="primary-button" onClick={() => setIsModalOpen(true)}>
            + Add Medical Detail
          </button>
        </header>

        {/* Health Records Grid */}
        <section className="section-margin">
          <div className="section-header">
            <h2 className="section-title">Medical Directory</h2>
            <span className="info-badge">{healthRecords.length} Records Saved</span>
          </div>

          <div className="grid-container">
            {healthRecords.map((record) => (
              <div key={record.id} className="health-card">
                <div className="vault-header">
                  <h3 className="card-title">{record.title}</h3>
                  <span className={`badge ${record.badgeType}`}>
                    {record.badgeText}
                  </span>
                </div>
                <p className="card-description">
                  Member: <strong>{record.member}</strong> | Category: {record.category}
                </p>
                <div className="vault-footer">
                  <span className="meta-text">Updated {record.lastUpdated}</span>
                  <button className="secondary-button">View Details</button>
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>

      {/* Add Medical Record Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-container">
            <h2 className="modal-title">Add Family Medical Detail</h2>
            <form onSubmit={handleAddMedicalDetail}>
              <div className="form-group">
                <label className="form-label">Family Member Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Lee, Sarah, Leo"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Record Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Blood Type & Allergies, Dental Care"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Emergency Contacts, Pharmacy, Cardiology"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status Priority</label>
                <select
                  className="form-select"
                  value={statusTag}
                  onChange={(e) => setStatusTag(e.target.value)}
                >
                  <option value="info">Info / Standard (Sky Blue)</option>
                  <option value="success">Verified / Up to Date (Emerald Green)</option>
                  <option value="warning">Refill / Action Needed (Warm Orange)</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save Medical Detail
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}