import { NavLink } from 'react-router-dom';
import { NotebookPen, ChartNoAxesColumn } from 'lucide-react';

export default function ParkingNav() {
  return (
    <nav className="parking-nav" aria-label="Navigasi utama">
      <NavLink to="/" end>
        <NotebookPen />
        <span>Catat parkir</span>
      </NavLink>
      <NavLink to="/admin">
        <ChartNoAxesColumn />
        <span>Rekap admin</span>
      </NavLink>
    </nav>
  );
}
