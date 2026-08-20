'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Keyboard } from 'lucide-react';

const SHORTCUTS = [
  { keys: ['?'], description: 'Показать/скрыть горячие клавиши' },
  { keys: ['R'], description: 'Обновить данные' },
  { keys: ['1-6'], description: 'Выбрать регион' },
  { keys: ['F'], description: 'Полноэкранный режим карты' },
  { keys: ['Esc'], description: 'Закрыть диалог / выйти из полноэкранного' },
  { keys: ['/', 'S'], description: 'Фокус на поле поиска' },
  { keys: ['E'], description: 'Экспорт CSV' },
];

export default function KeyboardShortcuts() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Don't trigger if user is typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setIsOpen(false)}
        >
          <motion.div
            className="bg-tracker-card border border-tracker-border/50 rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-cyan-500/10 p-2 rounded-lg border border-cyan-500/20">
                <Keyboard className="h-5 w-5 text-cyan-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Горячие клавиши</h2>
                <p className="text-xs text-gray-400">Быстрые действия с клавиатуры</p>
              </div>
            </div>

            <div className="space-y-3">
              {SHORTCUTS.map(({ keys, description }) => (
                <div key={description} className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">{description}</span>
                  <div className="flex items-center gap-1">
                    {keys.map((key, i) => (
                      <span key={i}>
                        <kbd className="px-2 py-0.5 text-xs font-mono text-cyan-300 bg-cyan-950/50 border border-cyan-800/50 rounded">
                          {key}
                        </kbd>
                        {i < keys.length - 1 && (
                          <span className="text-gray-600 mx-1">+</span>
                        )}
                        </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-tracker-border/30 text-center">
              <button
                onClick={() => setIsOpen(false)}
                className="text-xs text-gray-400 hover:text-cyan-300 transition-colors"
              >
                Нажмите Esc или ? чтобы закрыть
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { SHORTCUTS };
