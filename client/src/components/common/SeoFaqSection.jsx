/**
 * Visible FAQ block for SEO (matches structured data on public pages).
 */
export default function SeoFaqSection({ title = 'Frequently asked questions', faq = [] }) {
  if (!faq?.length) return null;

  return (
    <section className="border-t border-gray-200 bg-gray-50 py-12 sm:py-16" aria-labelledby="seo-faq-heading">
      <div className="mx-auto max-w-3xl px-4">
        <h2 id="seo-faq-heading" className="mb-6 text-xl font-bold text-gray-900 sm:text-2xl">
          {title}
        </h2>
        <dl className="space-y-4">
          {faq.map((item) => (
            <div
              key={item.question}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <dt className="font-semibold text-gray-900">{item.question}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-gray-600">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
