interface NotFoundPageProps {
  onNavigate: (route: string) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      <div className="text-7xl font-black text-ft-green mb-4">404</div>
      <h1 className="text-xl font-bold text-gray-900 mb-2">Sahifa topilmadi</h1>
      <p className="text-sm text-gray-500 mb-6">Siz qidirayotgan sahifa mavjud emas yoki ko'chirilgan.</p>
      <button
        onClick={() => onNavigate('/')}
        className="px-6 py-3 bg-ft-green text-white font-bold rounded-full hover:bg-ft-green-dark transition-colors text-sm"
      >
        Bosh sahifaga qaytish
      </button>
    </div>
  );
}
