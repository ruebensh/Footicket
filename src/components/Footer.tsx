interface FooterProps {
  onNavigate: (route: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-gray-100 bg-white mt-16">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 font-bold text-lg text-ft-pitch">
            <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="15" fill="#064e3b" />
              <circle cx="16" cy="16" r="6" fill="none" stroke="#fff" strokeWidth="1.4" />
            </svg>
            Foo<span className="text-ft-green">ticket</span>
          </div>
          <p className="mt-2 text-xs text-gray-500 max-w-xs">
            Futbol chiptalarini onlayn sotish platformasi. O'yinlarni tanlang,
            o'rinni bron qiling va stadionda bemalol rohatlaning.
          </p>
        </div>

        <div>
          <h4 className="font-bold text-sm text-gray-800 mb-3">Platforma</h4>
          <ul className="space-y-2 text-xs text-gray-500">
            <li>
              <button onClick={() => onNavigate('/')} className="hover:text-ft-green-dark">O'yinlar</button>
            </li>
            <li>
              <button onClick={() => onNavigate('/tickets')} className="hover:text-ft-green-dark">Mening chiptalarim</button>
            </li>
            <li>
              <button onClick={() => onNavigate('/about')} className="hover:text-ft-green-dark">Biz haqimizda</button>
            </li>
            <li>
              <button onClick={() => onNavigate('/contact')} className="hover:text-ft-green-dark">Bog'lanish</button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-sm text-gray-800 mb-3">Yordam</h4>
          <ul className="space-y-2 text-xs text-gray-500">
            <li>Email: support@footicket.uz</li>
            <li>Tel: +998 71 200 00 00</li>
            <li>Toshkent, O'zbekiston</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-100 py-4 text-center text-[11px] text-gray-400">
        © {new Date().getFullYear()} Footicket. Barcha huquqlar himoyalangan.
      </div>
    </footer>
  );
}
