import React, { useState } from 'react';
import './Health.css';

export default function Health() {
  const [selectedFamilyMember, setSelectedFamilyMember] = useState('All');

  // Sample Health Vault Documents
  const healthRecords = [
    {
      id: 1,
      title: "Immunization Records",
      category: "Pediatric & Adult",
      member: "Leo (Child)",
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
  ];

  // Sample Vitals Tracking Data
  const vitalsSummary = [
    { id: 1, label: "Blood Pressure", value: "118 / 78 mmHg", status: "Normal", type: "success" },
    { id: 2, label: "Heart Rate", value: "72 bpm", status: "Resting", type: "info" },
    { id: 3, label: "Medication Schedule", value: "2 / 3 Taken Today", status: "1 Pending", type: "warning" }
  ];

  return (
    <div className="health-canvas">
      <div className="health-container">
        
        {/* Header Section */}
        <header className="health-header">
          <h1 className="health-heading">Family Health Vault & Care</h1>
          <p className="health-subheading">
            Track daily vitals, manage health documents, and coordinate family care schedules.
          </p>
        </header>

        {/* Vitals Summary Overview Grid */}
        <section className="section-margin">
          <div className="section-header">
            <h2 className="section-title">Today's Health Overview</h2>
            <span className="info-badge">Synced Live</span>
          </div>

          <div className="grid-container">
            {vitalsSummary.map((vital) => (
              <div key={vital.id} className="health-card">
                <span className="meta-text">{vital.label}</span>
                <div className="vital-value">{vital.value}</div>
                <div className="vital-status">
                  <span className={`badge ${vital.type}`}>{vital.status}</span>
                  <button className="secondary-button">Details</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Health Vault Records Grid */}
        <section className="section-margin">
          <div className="section-header">
            <h2 className="section-title">Health Vault Documents</h2>
            <span className="info-badge">Shared Family Directory</span>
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
                  {record.category} • <strong>{record.member}</strong>
                </p>
                <div className="vault-footer">
                  <span className="meta-text">Updated {record.lastUpdated}</span>
                  <button className="secondary-button">View File</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* New Health Record Upload Form Card */}
        <section className="section-margin">
          <div className="health-card">
            <h2 className="section-title" style={{ marginBottom: '16px' }}>Upload New Health Document</h2>
            
            <div className="grid-container">
              <div className="form-group">
                <label className="form-label">Document Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Lab Results, Lab Referral"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Pharmacy, Dental, Checkup"
                />
              </div>
            </div>

            <button className="primary-button" style={{ marginTop: '12px' }}>
              Save to Health Vault
            </button>
          </div>
        </section>

      </div>
    </div>
  );
}