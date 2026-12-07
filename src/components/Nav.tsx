import { NavLink } from 'react-router-dom';

export const Nav = () => (
  <nav className="nav" aria-label="Main">
    <NavLink to="/" end>Home</NavLink>
    <NavLink to="/twin">Music twin</NavLink>
    <NavLink to="/artists">Artists</NavLink>
  </nav>
);
