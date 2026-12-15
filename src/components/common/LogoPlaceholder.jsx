import React from 'react';
import { Link } from 'react-router-dom';
import './LogoPlaceholder.css';

const LogoPlaceholder = () => {
  return (
    <Link to="/" className="logo-placeholder" aria-label="SynCorrazon home">
      <img src="/assets/synco-logo.png" alt="SynCorrazon" />
    </Link>
  );
};

export default LogoPlaceholder;