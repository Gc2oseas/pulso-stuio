import React, { useEffect, useRef, useState } from 'react';
import {
  Gift,
  Heart,
  Pin,
  PinOff,
  Plug,
  Send,
  Share2,
  Trash2,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { AlertKind, ChatMessage } from '../types/studio';
import { ChatBridgeStatus } from '../utils/tiktokChatBridge';

interface ChatAlertsPanelProps {
  messages: ChatMessage[];
  pinnedMessageId: string | null;
  onSendHostMessage: (text: string) => void;
  onTogglePin: (msg: ChatMessage) => void;
  onClearChat: () => void;
  onTriggerAlert: (kind: AlertKind, username: string, detail: string, coins?: number) => void;
  chatBridgeUrl: string;
  onChangeChatBridgeUrl: (url: string) => void;
  chatBridgeStatus: ChatBridgeStatus;
  chatBridgeMessage?: string;
  onConnectChatBridge: () => void;
  onDisconnectChatBridge: () => void;
  demoFeedEnabled: boolean;
  onToggleDemoFeed: () => void;
}

export const ChatAlertsPanel: React.FC<ChatAlertsPanelProps> = React.memo(({
  messages,
  pinnedMessageId,
  onSendHostMessage,
  onTogglePin,
  onClearChat,
  onTriggerAlert,
  chatBridgeUrl,
  onChangeChatBridgeUrl,
  chatBridgeStatus,
  chatBridgeMessage,
  onConnectChatBridge,
  onDisconnectChatBridge,
  demoFeedEnabled,
  onToggleDemoFeed,
}) => {
  const [filter, setFilter] = useState<'all' | 'gifts' | 'host'>('all');
  const [draft, setDraft] = useState('');
  const [showBridgeBox, setShowBridgeBox] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const filteredMessages = messages.filter((m) => {
    if (filter === 'gifts') return m.role === 'gifter';
    if (filter === 'host') return m.role === 'host';
    return true;
  });

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [filteredMessages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendHostMessage(text);
    setDraft('');
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#222733] bg-[#11141B]">
      {/* Header & Connection toggle */}
      <div className="border-b border-[#222733] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Chat de TikTok</h2>
            <p className="mt-0.5 text-[11px] text-[#8E98AE]">
              {chatBridgeStatus === 'connected'
                ? 'Conectado · Tiempo real'
                : demoFeedEnabled
                ? 'Simulación local activa'
                : 'Sin conexión en segundo plano'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowBridgeBox((v) => !v)}
              title="Conectar TikFinity / WebSocket"
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                chatBridgeStatus === 'connected'
                  ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                  : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
              }`}
            >
              <Plug className="h-3.5 w-3.5" />
              <span>Puente</span>
            </button>
          </div>
        </div>

        {/* Collapsible TikFinity / Custom WebSocket Bridge */}
        {showBridgeBox && (
          <div className="mt-3 space-y-2.5 border-t border-[#222733] pt-3">
            <label className="block text-[11px] text-[#9AA3B5]">
              WebSocket TikFinity o Relay local
              <input
                type="text"
                value={chatBridgeUrl}
                onChange={(e) => onChangeChatBridgeUrl(e.target.value)}
                placeholder="ws://localhost:21213"
                className="mt-1 w-full rounded border border-[#262B38] bg-[#161A23] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
              />
            </label>

            <div className="flex items-center gap-2">
              {chatBridgeStatus === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectChatBridge}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#2D3342] bg-[#1A1F2C] px-3 py-1.5 text-xs font-medium text-[#E2E7F0] hover:bg-[#232939]"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>Desconectar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectChatBridge}
                  disabled={chatBridgeStatus === 'connecting'}
                  className="flex-1 rounded-md bg-[#FE2C55] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E1244A] disabled:opacity-50"
                >
                  {chatBridgeStatus === 'connecting' ? 'Conectando…' : 'Conectar Chat'}
                </button>
              )}

              <button
                type="button"
                onClick={onToggleDemoFeed}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                  demoFeedEnabled
                    ? 'border-[#FE2C55]/60 bg-[#FE2C55]/15 text-white'
                    : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                }`}
              >
                {demoFeedEnabled ? 'Detener prueba' : 'Probar flujo'}
              </button>
            </div>

            {chatBridgeMessage && (
              <p
                className={`text-[11px] leading-relaxed ${
                  chatBridgeStatus === 'error' ? 'text-amber-400' : 'text-[#9AA3B5]'
                }`}
              >
                {chatBridgeMessage}
              </p>
            )}
          </div>
        )}

        {/* Segmented filter tabs */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-md bg-[#171B24] p-0.5">
            {(
              [
                { id: 'all', label: 'Todo' },
                { id: 'gifts', label: 'Regalos' },
                { id: 'host', label: 'Anfitrión' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#262D3E] text-white'
                    : 'text-[#8E98AE] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              title="Limpiar chat"
              className="flex h-7 w-7 items-center justify-center rounded text-[#7D879C] hover:bg-[#1B202C] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Chat message feed */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {filteredMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-3">
            <p className="text-xs font-medium text-[#CBD2E1]">Sin mensajes todavía</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#7D879C]">
              Conecta tu puente de TikTok Live (TikFinity) o usa el botón de prueba para previsualizar el chat y las alertas en tu lienzo.
            </p>
            <button
              type="button"
              onClick={onToggleDemoFeed}
              className="mt-3 rounded-md border border-[#2A3040] bg-[#171B24] px-3 py-1.5 text-xs font-medium text-[#E2E7F0] hover:border-[#3A4358] hover:text-white"
            >
              {demoFeedEnabled ? 'Detener simulación' : 'Simular chat en vivo'}
            </button>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isPinned = msg.id === pinnedMessageId;
            return (
              <div
                key={msg.id}
                className={`group rounded-md border px-3 py-2 text-xs transition-colors ${
                  isPinned
                    ? 'border-[#FE2C55]/60 bg-[#FE2C55]/10'
                    : 'border-[#1E2330] bg-[#151922]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
                    <span
                      className={`truncate font-semibold ${
                        msg.role === 'host'
                          ? 'text-[#FE2C55]'
                          : msg.role === 'gifter'
                          ? 'text-amber-400'
                          : 'text-[#DCE1EC]'
                      }`}
                    >
                      @{msg.username}
                    </span>
                    <span aria-hidden="true" className="text-[#566075]">
                      ·
                    </span>
                    <span className="font-mono text-[10px] text-[#7D879C] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTogglePin(msg)}
                    title={isPinned ? 'Quitar de la pantalla' : 'Fijar comentario en el lienzo'}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors ${
                      isPinned
                        ? 'text-[#FE2C55] hover:bg-[#FE2C55]/20'
                        : 'text-[#7D879C] opacity-0 hover:bg-[#232938] hover:text-white group-hover:opacity-100'
                    }`}
                  >
                    {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                </div>

                <p className="mt-1 leading-relaxed text-[#E6EAF2]">{msg.text}</p>

                {msg.giftName && (
                  <p className="mt-1 font-mono text-[11px] text-amber-400 tabular-nums">
                    Regalo: {msg.giftName} {msg.giftCoins ? `· ${msg.giftCoins} monedas` : ''}
                  </p>
                )}
              </div>
            );
          })
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Quick real-time alert test strip */}
      <div className="border-t border-[#222733] px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#9AA3B5]">Disparar alerta en vivo</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onTriggerAlert('gift', 'camila.studio', '1× Rosa', 1)}
            className="flex flex-col items-center gap-1 rounded border border-[#262B38] bg-[#161A23] py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:border-[#FE2C55]/60 hover:text-white"
          >
            <Gift className="h-3.5 w-3.5 text-[#FE2C55]" />
            <span>Rosa</span>
          </button>
          <button
            type="button"
            onClick={() => onTriggerAlert('follow', 'mateo_live', 'Nuevo seguidor')}
            className="flex flex-col items-center gap-1 rounded border border-[#262B38] bg-[#161A23] py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:border-[#16A34A]/60 hover:text-white"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>Seguidor</span>
          </button>
          <button
            type="button"
            onClick={() => onTriggerAlert('share', 'sofia_ar', 'Compartió el live')}
            className="flex flex-col items-center gap-1 rounded border border-[#262B38] bg-[#161A23] py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:border-sky-400/60 hover:text-white"
          >
            <Share2 className="h-3.5 w-3.5 text-sky-400" />
            <span>Compartir</span>
          </button>
          <button
            type="button"
            onClick={() => onTriggerAlert('like', 'valeria.mx', '+500 Me gusta')}
            className="flex flex-col items-center gap-1 rounded border border-[#262B38] bg-[#161A23] py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:border-amber-400/60 hover:text-white"
          >
            <Heart className="h-3.5 w-3.5 text-amber-400" />
            <span>Meta</span>
          </button>
        </div>
      </div>

      {/* Host message composer */}
      <form onSubmit={handleSubmit} className="border-t border-[#222733] p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Responder como anfitrión…"
            className="min-w-0 flex-1 rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 text-xs text-white placeholder-[#6D768A] outline-none focus:border-[#FE2C55]"
          />
          <button
            type="submit"
            aria-label="Enviar mensaje"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#FE2C55] text-white transition-colors hover:bg-[#E1244A]"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
});
