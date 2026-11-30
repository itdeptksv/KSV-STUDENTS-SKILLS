import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Button from './Button';

export default function BackButton({ fallbackTo = '/home', className = '' }) {
  const navigate = useNavigate();

  const handleBack = () => {
    const historyIndex = typeof window !== 'undefined' ? window.history.state?.idx : 0;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }

    navigate(fallbackTo, { replace: true });
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={handleBack}
      className={className}
      aria-label="Back"
    >
      <ArrowLeft size={16} />
      Back
    </Button>
  );
}
