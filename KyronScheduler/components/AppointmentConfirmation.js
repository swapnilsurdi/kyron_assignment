import React from 'react';
import { FaCheckCircle, FaCalendarCheck, FaUserMd, FaClock, FaMapMarkerAlt, FaEnvelope } from 'react-icons/fa';
import { OFFICE_INFO } from '../data/doctors';

const AppointmentConfirmation = ({ confirmation }) => {
  const { confirmation_code, details } = confirmation;

  // Parse address from OFFICE_INFO
  const addressParts = OFFICE_INFO.address.split(', ');
  const addressLine1 = addressParts.slice(0, 2).join(', ');
  const addressLine2 = addressParts.slice(2).join(', ');

  return (
    <div className="appointment-confirmation glass-card confirmation-animate">
      <div className="confirmation-header">
        <div className="confirmation-check">
          <FaCheckCircle />
        </div>
        <h3>Appointment Confirmed!</h3>
        <span className="confirmation-code">#{confirmation_code}</span>
      </div>

      <div className="confirmation-details">
        <div className="confirmation-row">
          <FaUserMd />
          <div>
            <span className="detail-label">Provider</span>
            <span className="detail-value">{details.doctor}</span>
            {details.specialty && <span className="detail-sub">{details.specialty}</span>}
          </div>
        </div>

        <div className="confirmation-row">
          <FaCalendarCheck />
          <div>
            <span className="detail-label">Date</span>
            <span className="detail-value">{details.date}</span>
          </div>
        </div>

        <div className="confirmation-row">
          <FaClock />
          <div>
            <span className="detail-label">Time</span>
            <span className="detail-value">{details.time}</span>
          </div>
        </div>

        <div className="confirmation-row">
          <FaMapMarkerAlt />
          <div>
            <span className="detail-label">Location</span>
            <span className="detail-value">{addressLine1}</span>
            <span className="detail-sub">{addressLine2}</span>
          </div>
        </div>

        {details.reason && (
          <div className="confirmation-reason">
            <span className="detail-label">Reason</span>
            <span className="detail-value">{details.reason}</span>
          </div>
        )}
      </div>

      <div className="confirmation-footer">
        <FaEnvelope />
        <span>In production, a confirmation would be sent to your email and phone.</span>
      </div>
    </div>
  );
};

export default AppointmentConfirmation;
