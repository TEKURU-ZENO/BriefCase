# Evaluation sources

The request texts in `data/dev/` and `data/holdout/` are concise paraphrases of public Reddit project posts, not verbatim copies. Gold slots reflect only stated details in each post; an omitted field is labelled missing only where the project brief would need that field confirmed. URLs were accessed on 2026-12-08. The split was fixed before scoring: dev is for iteration, holdout is reserved for final comparison.

| Case | Public source |
| --- | --- |
| `public-product-site` | [I need a minimalist website, branding and logo to sell my product](https://www.reddit.com/r/slavelabour/comments/xojy4o/) |
| `public-portfolio-copy` | [Looking for a great website designer / copywriter](https://www.reddit.com/r/slavelabour/comments/s17icp/) |
| `public-design-to-live` | [Still looking for a website developer. I have design ready](https://www.reddit.com/r/slavelabour/comments/tawto7/) |
| `public-four-page-wordpress` | [Website Developer Needed for Wordpress Website](https://www.reddit.com/r/slavelabour/comments/qlntcj/) |
| `public-landing-page` | [Website Developer Needed for a Landing Page](https://www.reddit.com/r/slavelabour/comments/subftz/) |
| `public-website-developer` | [Competent web designer to build a website and help set up hosting](https://www.reddit.com/r/slavelabour/comments/un54x8/) |
| `public-static-business-site` | [I need a static website for a small business](https://www.reddit.com/r/slavelabour/comments/ru7fjt/) |
| `public-charity-site` | [Need website for a Charity](https://www.reddit.com/r/slavelabour/comments/pg3e8o/) |
| `public-calculator-alert` | [Need a coder to build a website](https://www.reddit.com/r/slavelabour/comments/s9b1pr/) |
| `public-two-sites` | [Need a web designer to build two websites](https://www.reddit.com/r/slavelabour/comments/qqfl71/) |
| `public-single-site-build` | [Website Developer Needed for Single Project](https://www.reddit.com/r/forhire/comments/1lpqa9z/) |
| `public-prototype-site` | [Remote Web Developer for Prototype Listing Site](https://www.reddit.com/r/forhire/comments/1dt5p4a/) |
| `public-real-estate-site` | [Web Developer for a Real Estate Project](https://www.reddit.com/r/forhire/comments/1gmnac9/) |
| `public-five-to-ten-pages` | [Website Developer Needed, Long Term](https://www.reddit.com/r/forhire/comments/1lg8xay/) |
| `public-elementor-edits` | [Web Designer/Dev for Elementor Website Edits](https://www.reddit.com/r/forhire/comments/1d99vq0/) |
| `public-seven-page-agency-site` | [Reliable Web Developer, project-by-project](https://www.reddit.com/r/WebDevJobs/comments/1xqwfx1/) |
| `public-redesign-quick` | [Help me make a website](https://www.reddit.com/r/freelance_forhire/comments/1tuwg1y/) |
| `public-metals-site` | [Web design freelance work for metals company](https://www.reddit.com/r/DesignJobs/comments/1j8rmcv/) |
| `public-mobile-learning` | [Mobile App](https://www.reddit.com/r/slavelabour/comments/189and6/) |
| `public-addiction-support-app` | [Mobile app developer Flutter](https://www.reddit.com/r/slavelabour/comments/ql1i4i/) |
| `public-mobile-addiction-app` | [Flutter developer](https://www.reddit.com/r/slavelabour/comments/t3eidy/) |
| `public-two-project-sites` | [Single Page Website design request](https://www.reddit.com/r/WebDeveloperJobs/comments/1mwldzw/) |
| `public-vague-website-request` | [Web Developer Needed for a Website Project](https://www.reddit.com/r/ForHireFreelance/comments/1xi9xwo/) |
| `public-website-partnership` | [Hiring SEO Expert to Open Website Together](https://www.reddit.com/r/forhire/comments/1i8h3vz/) |
| `public-job-listing-site` | [Advice on hiring for a website with CV submissions and job listings](https://www.reddit.com/r/DigitalMarketing/comments/1s72kyv/) |

Some posts are vague, old, or describe a project only briefly. Their paraphrases preserve that uncertainty rather than filling gaps from comments or outside assumptions. Review the source text before using any score as a product quality claim.

## Synthetic cases (Round 3)

Round 3 added 25 more cases (15 to `dev`, 10 to `holdout`) to widen project-type and phrasing coverage. These are **synthetic**, not paraphrases of specific public posts: they are written in the style of real freelance intake messages across clinics, shops, apps, dashboards and brand work. They are not attributed to source URLs because inventing a citation for a composed request would be dishonest. Their `id` values all begin with `syn-`.

Because these cases were authored, they are easier by construction and tend to score better than the real paraphrases. **To avoid inflating the headline, accuracy is reported on the original 10 real held-back cases, not on the mixed set.** The original 10 real `holdout` cases are unchanged; no rule was ever tuned against any held-back case (real or synthetic). Synthetic labels were checked for consistency with the rules engine by a validation pass before committing.

| Split | Synthetic ids |
| --- | --- |
| dev | `syn-dental-clinic`, `syn-yoga-landing`, `syn-fitness-app`, `syn-bakery-shop`, `syn-law-firm`, `syn-portfolio-artist`, `syn-saas-dashboard`, `syn-charity-redesign`, `syn-restaurant-site`, `syn-delivery-app`, `syn-brand-identity`, `syn-realtor-landing`, `syn-school-portal`, `syn-event-site`, `syn-ecom-fashion` |
| holdout | `syn-clinic-booking`, `syn-travel-landing`, `syn-recipe-app`, `syn-nonprofit-site`, `syn-salon-site`, `syn-crm-dashboard`, `syn-photographer`, `syn-events-app`, `syn-consultant-brand`, `syn-blog-redesign` |
