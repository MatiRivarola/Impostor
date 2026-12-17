import React, { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X, Download } from 'lucide-react';

export const ReloadPrompt: React.FC = () => {
  const {
    offlineReady: [, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('SW Registered: ' + r);
    },
    onRegisterError(error) {
      console.log('SW registration error', error);
    },
  });

  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
    setInstallPrompt(null);
  };

  if (!needRefresh && !installPrompt) return null;
  return (
    <aside className="install">
      {needRefresh ? (
        <button onClick={() => updateServiceWorker(true)}>
          <RefreshCw size={16} />
          Actualizar aplicación
        </button>
      ) : (
        <button onClick={handleInstall}>
          <Download size={16} />
          Instalar aplicación
        </button>
      )}
      <button onClick={close} aria-label="Cerrar aviso">
        <X size={16} />
      </button>
    </aside>
  );
};
