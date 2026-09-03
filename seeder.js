require('dotenv').config();
// Seeding writes hundreds of rows; let the hooks stand down and run one full
// rebuild afterwards (node scripts/reindex.js) instead of a re-index per model.
process.env.DISABLE_AUTO_REINDEX = 'true';
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Service = require('./models/Service');
const Portfolio = require('./models/Portfolio');
const Blog = require('./models/Blog');
const User = require('./models/User');
const Plan = require('./models/Plan');
const Review = require('./models/Review');

const services = [
  {
    title: 'Web Development',
    shortDescription: 'Modern, responsive, and SEO-friendly websites built with the latest technologies to grow your business online.',
    description: 'Our web development team crafts scalable, high-performance websites tailored to your business goals. From corporate sites to complex web applications, we use modern frameworks like React, Next.js, and Node.js to deliver fast, secure, and engaging experiences.',
    icon: 'globe',
    features: ['Responsive Design', 'SEO Optimized', 'Fast Loading', 'Secure Architecture', 'CMS Integration'],
    order: 1,
  },
  {
    title: 'App Development',
    shortDescription: 'High-performance Android and iOS apps with smooth functionality and user-friendly design.',
    description: 'We build native and cross-platform mobile applications that delight users and drive engagement. Whether you need a startup MVP or a robust enterprise app, our team uses Flutter, React Native, and native technologies to deliver excellence.',
    icon: 'smartphone',
    features: ['iOS & Android', 'Cross-Platform', 'Native Performance', 'Push Notifications', 'API Integration'],
    order: 2,
  },
  {
    title: 'UI/UX Design',
    shortDescription: 'User-centric designs that boost engagement, satisfaction, and conversion rates.',
    description: 'Beautiful, intuitive interfaces are at the heart of every successful product. Our designers research, prototype, and iterate to create experiences that users love and businesses thrive on.',
    icon: 'palette',
    features: ['User Research', 'Wireframing', 'Prototyping', 'Design Systems', 'Usability Testing'],
    order: 3,
  },
  {
    title: 'SEO Optimization',
    shortDescription: 'Boost rankings, traffic, and leads with proven on-page and off-page SEO strategies.',
    description: 'Our SEO specialists help you climb search engine rankings through technical SEO audits, keyword research, content optimization, and quality link building. Get found by the customers who matter.',
    icon: 'trending-up',
    features: ['Keyword Research', 'On-Page SEO', 'Technical SEO', 'Link Building', 'Analytics & Reports'],
    order: 4,
  },
  {
    title: 'Digital Marketing',
    shortDescription: 'Grow your brand with SEO, social media, Google Ads, and content marketing.',
    description: 'Reach your audience where they spend time. Our digital marketing strategies combine paid ads, organic social, email campaigns, and content to drive measurable growth for your business.',
    icon: 'megaphone',
    features: ['Social Media Management', 'Google Ads', 'Email Marketing', 'Content Strategy', 'Analytics'],
    order: 5,
  },
  {
    title: 'Graphic Design',
    shortDescription: 'Creative and professional designs that elevate your brand identity.',
    description: 'From logos to full brand identities, posters to social media creatives, our designers bring your vision to life with eye-catching visuals that communicate your story.',
    icon: 'image',
    features: ['Logo Design', 'Brand Identity', 'Print Design', 'Social Media Graphics', 'Packaging'],
    order: 6,
  },
  {
    title: 'Domain & Hosting',
    shortDescription: 'Reliable hosting with 99.9% uptime, free SSL, daily backups, and affordable plans.',
    description: 'Get your website online with confidence. Our hosting infrastructure offers blazing-fast speeds, robust security, automated backups, and 24/7 monitoring at competitive prices.',
    icon: 'server',
    features: ['99.9% Uptime', 'Free SSL', 'Daily Backups', '24/7 Support', 'cPanel Access'],
    order: 7,
  },
  {
    title: 'Content Writing',
    shortDescription: 'Professional content and copywriting that engages audiences and grows your brand.',
    description: 'Words that convert. Our content team crafts blog posts, web copy, product descriptions, and marketing material that capture attention and drive action.',
    icon: 'pen-tool',
    features: ['Blog Writing', 'Copywriting', 'SEO Content', 'Product Descriptions', 'Email Copy'],
    order: 8,
  },
  {
    title: 'Quality Backlinks',
    shortDescription: 'Boost your search rankings with high-authority backlinks from trusted sources.',
    description: 'Build domain authority and improve rankings with our white-hat link building service. We secure quality backlinks from reputable, niche-relevant websites.',
    icon: 'link',
    features: ['Guest Posting', 'Niche Edits', 'Authority Links', 'Manual Outreach', 'Monthly Reports'],
    order: 9,
  },
];

const portfolio = [
  {
    title: 'Modern E-Commerce Platform',
    category: 'web',
    description: 'A full-featured online shopping platform with payment integration and inventory management.',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800',
    technologies: ['React', 'Node.js', 'MongoDB', 'Stripe'],
    client: 'RetailCo',
    isFeatured: true,
  },
  {
    title: 'FoodieHub Mobile App',
    category: 'mobile',
    description: 'Cross-platform food delivery application with real-time order tracking.',
    image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800',
    technologies: ['React Native', 'Firebase', 'Node.js'],
    client: 'FoodieHub',
    isFeatured: true,
  },
  {
    title: 'TechStart Brand Identity',
    category: 'branding',
    description: 'Complete brand identity package including logo, guidelines, and marketing materials.',
    image: 'https://images.unsplash.com/photo-1561070791-2526d30994b8?w=800',
    technologies: ['Illustrator', 'Photoshop', 'Figma'],
    client: 'TechStart',
  },
  {
    title: 'Corporate Dashboard',
    category: 'web',
    description: 'Analytics dashboard with real-time data visualization for business intelligence.',
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800',
    technologies: ['React', 'D3.js', 'Express', 'PostgreSQL'],
    client: 'DataCorp',
  },
  {
    title: 'FitLife Wellness App',
    category: 'mobile',
    description: 'Fitness tracking app with personalized workout plans and nutrition guidance.',
    image: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800',
    technologies: ['Flutter', 'Firebase', 'Node.js'],
    client: 'FitLife',
  },
  {
    title: 'Restaurant Booking Platform',
    category: 'web',
    description: 'Online table reservation system with menu management and customer reviews.',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
    technologies: ['Next.js', 'MongoDB', 'Tailwind CSS'],
    client: 'DineEasy',
  },
  {
    title: 'EduLearn Platform',
    category: 'web',
    description: 'Online learning platform with video courses, quizzes, and student progress tracking.',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800',
    technologies: ['React', 'Node.js', 'MongoDB', 'AWS S3'],
    client: 'EduLearn',
    isFeatured: true,
  },
  {
    title: 'GreenLeaf Logo & Branding',
    category: 'graphics',
    description: 'Eco-friendly brand identity for a sustainable products company.',
    image: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=800',
    technologies: ['Illustrator', 'Photoshop'],
    client: 'GreenLeaf',
  },
  {
    title: 'Travel Booking Mobile App',
    category: 'mobile',
    description: 'Hotel and flight booking app with seamless payment integration.',
    image: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800',
    technologies: ['React Native', 'Redux', 'Stripe'],
    client: 'WanderTrip',
  },
];

const blogs = [
  {
    title: 'Why Custom Web Design Beats Templates Every Time',
    excerpt: 'Discover why investing in a custom website pays dividends compared to off-the-shelf templates, from branding to performance and SEO.',
    content: `<p>In the digital age, your website is often the first impression customers have of your business. While template-based solutions promise quick launches, custom web design delivers something templates never can: a unique experience that truly represents your brand.</p>
    <h2>Brand Identity</h2>
    <p>A custom website is built around your brand. Every color, font, and animation reinforces who you are. Templates force you into a box that thousands of others share.</p>
    <h2>Performance</h2>
    <p>Custom code is leaner. No bloated plugins or unused features. Your site loads faster, ranks higher, and keeps visitors engaged longer.</p>
    <h2>Scalability</h2>
    <p>As your business grows, your website should grow with you. Custom solutions are built to scale, while templates often hit walls.</p>`,
    coverImage: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?w=800',
    category: 'Web Development',
    tags: ['web design', 'custom development', 'business'],
    author: 'Tech Team',
  },
  {
    title: 'Affordable Hosting Plans: What to Look For in 2026',
    excerpt: 'Choosing the right hosting provider can make or break your online presence. Here is what really matters when comparing plans.',
    content: `<p>Web hosting is the foundation of your online presence. Choose poorly and you face slow load times, downtime, and security headaches. Here is how to pick the right plan.</p>
    <h2>Uptime Guarantees</h2>
    <p>Look for providers offering at least 99.9% uptime. Anything less means hours of downtime each month.</p>
    <h2>Speed and Performance</h2>
    <p>SSD storage, modern PHP versions, and global CDN options dramatically improve site speed.</p>
    <h2>Security Features</h2>
    <p>Free SSL, automated backups, and malware scanning should be standard, not premium add-ons.</p>`,
    coverImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800',
    category: 'Hosting',
    tags: ['hosting', 'domains', 'web'],
    author: 'Tech Team',
  },
  {
    title: 'How Mobile Apps Drive Business Growth in 2026',
    excerpt: 'Mobile is no longer optional. Learn how a well-built app can transform customer engagement and revenue.',
    content: `<p>With over 6 billion smartphone users worldwide, mobile apps are how businesses meet customers today. Here is why every growing business needs one.</p>
    <h2>Direct Customer Engagement</h2>
    <p>Apps live on home screens. Push notifications, loyalty programs, and personalized experiences keep your brand top of mind.</p>
    <h2>Data and Insights</h2>
    <p>Mobile apps generate rich behavioral data that helps you understand and serve customers better.</p>
    <h2>Competitive Advantage</h2>
    <p>If your competitors have apps and you do not, you are losing ground daily. Time to catch up.</p>`,
    coverImage: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800',
    category: 'Mobile Development',
    tags: ['mobile', 'app development', 'business growth'],
    author: 'Tech Team',
  },
];

const plans = [
  {
    name: 'Starter',
    price: 'रु 999',
    period: 'per month',
    description: 'Perfect for small businesses just getting started.',
    features: [
      '10 Creative Graphics',
      'Social Media Management',
      'Basic SEO Setup',
      '1 Promo Video',
      'Profile & Cover Design',
      'Monthly Analytics Report',
    ],
    isPopular: false,
    isActive: true,
    ctaText: 'Get Started',
    ctaLink: '/contact',
    order: 1,
  },
  {
    name: 'Growth',
    price: 'रु 1,999',
    period: 'per month',
    description: 'Ideal for growing businesses ready to scale.',
    features: [
      '30 Creative Graphics',
      'Social Media Management',
      'Advanced SEO Setup',
      '4 Promo Videos',
      'Priority Customer Support',
      'Bi-Weekly Analytics Report',
      'Dedicated Account Manager',
    ],
    isPopular: true,
    isActive: true,
    ctaText: 'Choose Growth',
    ctaLink: '/contact',
    order: 2,
  },
  {
    name: 'Enterprise',
    price: 'रु 4,999',
    period: 'per month',
    description: 'Comprehensive solution for established brands.',
    features: [
      'Unlimited Graphics',
      'Full Social Media Management',
      'Premium SEO + Backlinks',
      '8+ Promo Videos',
      '24/7 Priority Support',
      'Weekly Analytics Reports',
      'Dedicated Team',
      'Custom Strategy Sessions',
    ],
    isPopular: false,
    isActive: true,
    ctaText: 'Contact Sales',
    ctaLink: '/contact',
    order: 3,
  },
];

const reviews = [
  {
    name: 'Sarah Mitchell',
    email: 'sarah@brightstart.example',
    role: 'Founder, BrightStart',
    image: 'https://i.pravatar.cc/100?img=1',
    rating: 5,
    text: 'The Maurisys team transformed our online presence completely. Our website now loads faster, looks stunning, and converts visitors into customers. Highly recommended.',
    isApproved: true,
    isFeatured: true,
  },
  {
    name: 'David Chen',
    email: 'david@finpath.example',
    role: 'CEO, FinPath',
    image: 'https://i.pravatar.cc/100?img=12',
    rating: 5,
    text: 'Working with Maurisys was a game-changer. They built our mobile app from scratch and delivered ahead of schedule. The quality and attention to detail were exceptional.',
    isApproved: true,
    isFeatured: true,
  },
  {
    name: 'Priya Sharma',
    email: 'priya@greenleaf.example',
    role: 'Marketing Director, GreenLeaf',
    image: 'https://i.pravatar.cc/100?img=5',
    rating: 5,
    text: 'Their SEO and digital marketing services doubled our organic traffic in just three months. Professional, responsive, and truly invested in our success.',
    isApproved: true,
    isFeatured: true,
  },
  {
    name: "Michael O'Brien",
    email: 'michael@craftworks.example',
    role: 'Operations Lead, CraftWorks',
    image: 'https://i.pravatar.cc/100?img=14',
    rating: 4,
    text: 'Solid team that understands business needs, not just code. The custom dashboard they built for us has saved hours of manual reporting every week.',
    isApproved: true,
  },
  {
    name: 'Aisha Khan',
    email: 'aisha@brewlab.example',
    role: 'Co-founder, BrewLab',
    image: 'https://i.pravatar.cc/100?img=9',
    rating: 5,
    text: 'Beautiful design work and clean handoff. They were patient through several rounds of feedback and never compromised on quality. Will definitely work with them again.',
    isApproved: true,
  },
];

const seedData = async () => {
  try {
    await connectDB();

    await Service.deleteMany();
    await Portfolio.deleteMany();
    await Blog.deleteMany();
    await User.deleteMany();
    await Plan.deleteMany();
    await Review.deleteMany();

    await Service.insertMany(services.map((s) => ({ ...s, slug: s.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') })));
    await Portfolio.insertMany(portfolio.map((p) => ({ ...p, slug: p.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') })));
    await Blog.insertMany(blogs.map((b) => ({ ...b, slug: b.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') })));
    await Plan.insertMany(plans);
    await Review.insertMany(reviews);

    await User.create({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'admin123',
      role: 'admin',
    });

    console.log('Data seeded successfully!');
    console.log(`  Services:  ${services.length}`);
    console.log(`  Portfolio: ${portfolio.length}`);
    console.log(`  Blogs:     ${blogs.length}`);
    console.log(`  Plans:     ${plans.length}`);
    console.log(`  Reviews:   ${reviews.length} (all approved)`);
    console.log('Admin Login -> email: admin@example.com | password: admin123');
    process.exit();
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedData();
