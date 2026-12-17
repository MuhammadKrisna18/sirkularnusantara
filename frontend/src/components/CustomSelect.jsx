import { useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = '-- Pilih --',
  title = 'Pilih Opsi',
  variant = 'light'
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => String(o.value) === String(value));

  const triggerClass =
    variant === 'header'
      ? 'w-full flex items-center justify-between gap-2 text-left text-white text-xs font-bold cursor-pointer py-0.5'
      : 'btn-field w-full flex items-center justify-between gap-2 rounded-lg border border-slate-300 px-3 text-xs bg-white font-semibold text-slate-900 cursor-pointer';

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClass}>
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} className={variant === 'header' ? 'text-teal-200 shrink-0' : 'text-slate-500 shrink-0'} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[80vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <button type="button" onClick={() => setOpen(false)} className="p-1 text-slate-500 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-1.5">
              {options.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(String(opt.value));
                      setOpen(false);
                    }}
                    className={`btn-field w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 border cursor-pointer ${
                      isSelected
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="leading-snug">{opt.label}</span>
                    {isSelected && <Check size={16} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
