import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, promptInstall } = usePWAInstall();
  if (!isInstallable) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void promptInstall();
      }}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0 ${
        compact ? 'px-2.5 py-1.5 text-xs font-medium' : 'px-3.5 py-2 text-xs font-semibold'
      }`}
    >
      <Download className="h-3.5 w-3.5 text-sky-400" />
      <span>Instalar App</span>
    </button>
  );
};

export const OfflineIndicator: React.FC<{ isOfflinePackage?: boolean }> = ({
  isOfflinePackage = false,
}) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (isOnline && !isOfflinePackage) return null;

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 whitespace-nowrap shrink-0">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>{isOfflinePackage ? 'Modo Offline Local' : 'Sin conexión (Offline)'}</span>
    </div>
  );
};
