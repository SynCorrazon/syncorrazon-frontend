import React from 'react';
import { useNavigate } from 'react-router-dom';
import './LogoPlaceholder.css';

const LogoPlaceholder = () => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="logo-placeholder"
      onClick={() => navigate('/')}
      aria-label="Go to SynCorrazon home"
    >
      <img src="/assets/synco-logo.png" alt="" />
    </button>
  );
};

export default LogoPlaceholder;