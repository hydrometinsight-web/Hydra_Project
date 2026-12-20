import Image from 'next/image'

export default function AboutPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-12 max-w-7xl mx-auto">
      {/* Hero Section */}
      <div className="relative w-full h-96 rounded-xl overflow-hidden mb-12 shadow-lg">
        <div className="absolute inset-0 bg-gradient-to-r from-[#1a1a1a] via-[#2d2d2d] to-[#1a1a1a]"></div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-white px-4 z-10">
            <div className="flex items-center justify-center mb-6">
              <Image src="/logo1.png" alt="HydroMetInsight Logo" width={80} height={80} className="w-20 h-20 object-contain" />
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold mb-4">About HydroMetInsight</h1>
            <p className="text-xl lg:text-2xl text-gray-300 max-w-3xl mx-auto">
              Independent insights on hydrometallurgy, critical metals, and battery recycling
            </p>
          </div>
        </div>
        {/* Decorative pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(147, 212, 25, 0.3) 1px, transparent 0)',
            backgroundSize: '40px 40px'
          }}></div>
        </div>
      </div>

      {/* What we cover and how we work */}
      <div className="bg-white rounded-xl shadow-md p-8 lg:p-12 mb-12">
        <div className="prose prose-lg max-w-none text-gray-700">
          <h2>What HydroMetInsight is</h2>
          <p>
            HydroMetInsight is an independent news and reference site about hydrometallurgy: the water-based chemistry used to
            recover metals from ores, concentrates and scrap. We follow the parts of the industry that are changing fastest:
            battery recycling and black mass refining, lithium, nickel and cobalt chemicals, rare earth separation, and the
            policies and supply contracts that decide where new plants are built.
          </p>
          <p>
            The site is written for process engineers, metallurgists, researchers and the people who fund and buy from these
            plants. A typical article answers three questions: what happened, how the process works, and what it changes for
            capacity, cost or supply.
          </p>

          <h2>Who runs it</h2>
          <p>
            HydroMetInsight is run by an independent editorial team with a background in hydrometallurgical process engineering, which is responsible for what the site publishes. Who we are and how we work is set out on the <a href="/editorial">editorial team page</a>. Questions,
            corrections and story tips reach the editors through the <a href="/sorular">contact page</a>.
          </p>

          <h2>How articles are made</h2>
          <ul>
            <li>
              <strong>Primary sources first.</strong> Stories start from company releases, stock-exchange filings, government
              decisions, patents and peer-reviewed papers. Every article ends with a list of the sources it used, with links.
            </li>
            <li>
              <strong>Each story is reviewed before publication.</strong> Candidate stories go into an approval list; only approved
              items are written up, and each one is checked for numbers, names and dates against its sources.
            </li>
            <li>
              <strong>Context, not copies.</strong> We do not republish press releases. Articles explain the chemistry and the
              equipment involved, compare the project with similar plants, and point out what is still unproven.
            </li>
            <li>
              <strong>Images are credited.</strong> Cover photos come from the company in the story and are credited on the image.
            </li>
            <li>
              <strong>Corrections.</strong> When we get something wrong we fix it in the article and say what changed.
            </li>
          </ul>
          <p>
            The full rules are in our <a href="/editorial">editorial policy</a>.
          </p>

          <h2>What else is on the site</h2>
          <ul>
            <li>
              <a href="/atlas">Facility Atlas</a>: a map of battery recycling and rare earth plants with their status, capacity
              and process route.
            </li>
            <li>
              <a href="/techinsight">TechInsight</a>: longer technical articles on leaching, solvent extraction and other unit
              operations.
            </li>
            <li>
              <a href="/events">Events</a> and <a href="/conferences/2027">the 2027 conference calendar</a>.
            </li>
            <li>
              <a href="/calculations">Engineering calculators</a> for molecular weights, units and acid demand in battery
              recycling.
            </li>
          </ul>

          <h2>Independence and advertising</h2>
          <p>
            HydroMetInsight is free to read and is paid for by advertising and clearly labelled sponsorships. Sponsors do not
            choose or review our articles, and sponsored content is always marked as such. See our{' '}
            <a href="/privacy">privacy policy</a> for how advertising cookies are used.
          </p>
        </div>
      </div>

      {/* Services/Features */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <div className="bg-white rounded-xl shadow-md p-6 text-center hover:shadow-xl transition-shadow">
          <div className="w-16 h-16 bg-[#93D419] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Latest News</h3>
          <p className="text-gray-600 text-sm">
            Stay updated with the latest news and developments in hydrometallurgy
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6 text-center hover:shadow-xl transition-shadow">
          <div className="w-16 h-16 bg-[#93D419] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Tech Insights</h3>
          <p className="text-gray-600 text-sm">
            Deep dive into technical insights and research findings
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6 text-center hover:shadow-xl transition-shadow">
          <div className="w-16 h-16 bg-[#93D419] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Events</h3>
          <p className="text-gray-600 text-sm">
            Discover conferences, workshops, and industry events
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6 text-center hover:shadow-xl transition-shadow">
          <div className="w-16 h-16 bg-[#93D419] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Calculations</h3>
          <p className="text-gray-600 text-sm">
            Access useful calculation tools for your work
          </p>
        </div>
      </div>

      {/* Contact CTA */}
      <div className="bg-gray-900 rounded-xl shadow-lg p-8 lg:p-12 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">Get in Touch</h2>
        <p className="text-gray-300 text-lg mb-6 max-w-2xl mx-auto">
          Questions, corrections or a story we should look at? Write to us.
        </p>
        <a
          href="/sorular"
          className="inline-flex items-center gap-2 bg-[#93D419] text-gray-900 px-8 py-3 rounded-lg hover:bg-[#7fb315] transition-colors font-medium text-sm"
        >
          Contact Us
        </a>
      </div>
    </div>
  )
}

