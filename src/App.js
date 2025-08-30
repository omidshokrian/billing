import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { ChevronDown, Search, Bell, Settings, User, Zap, FileText, BarChart2, Megaphone, Target, DollarSign, ArrowRight, Sun, Moon, Cloud, Users, Sliders, Briefcase, Shield, LogOut, TrendingUp, ShoppingCart, History, List, PlusCircle, Trash2, Wrench, ClipboardList, Wallet, AlertTriangle, MapPin, PowerOff, Bot, Activity } from 'lucide-react';

// --- MOCK DATA GENERATION --- //

const REGIONS = ["تهران-میرداماد", "تهران-طرشت", "تهران-سعادت آباد", "شیراز-معالی آباد", "اصفهان-جلفا", "اصفهان-غرب ۱"];
const CUSTOMER_CLASSES = ["مسکونی", "تجاری", "صنعتی"];
const METER_TYPES = ["هوشمند", "معمولی"];

const generateCustomers = (count = 80) => {
    let customers = [];
    for (let i = 0; i < count; i++) {
        const customerClass = CUSTOMER_CLASSES[Math.floor(Math.random() * CUSTOMER_CLASSES.length)];
        let baseline;
        if (customerClass === "مسکونی") baseline = Math.random() * 5 + 2; // 2-7 kW
        else if (customerClass === "تجاری") baseline = Math.random() * 20 + 10; // 10-30 kW
        else baseline = Math.random() * 80 + 20; // 20-100 kW

        customers.push({
            id: 5001 + i,
            name: `مشترک ${5001 + i}`,
            region: REGIONS[Math.floor(Math.random() * REGIONS.length)],
            class: customerClass,
            meterType: METER_TYPES[Math.random() > 0.35 ? 1 : 0],
            baseline_kw: parseFloat(baseline.toFixed(2)),
            joinedDate: new Date(new Date() - Math.random() * 365 * 2 * 24 * 60 * 60 * 1000),
            email: `customer${5001 + i}@example.com`,
        });
    }
    return customers;
};

const generateUsage = (customers, days = 60) => {
    const usage = [];
    const today = new Date();
    for (const customer of customers) {
        for (let d = 0; d < days; d++) {
            const date = new Date(today);
            date.setDate(today.getDate() - d);
            const dayOfWeekFactor = date.getDay() >= 5 ? 1.1 : 1.0; // Higher usage on weekends
            
            for(let hour = 0; hour < 24; hour++) {
                let slot;
                let slotMultiplier;
                if (hour >= 22 || hour < 7) {
                    slot = "کم‌باری";
                    slotMultiplier = 0.7;
                } else if (hour >= 17 && hour < 22) {
                    slot = "اوج بار";
                    slotMultiplier = 1.6;
                } else {
                    slot = "میان‌باری";
                    slotMultiplier = 1.0;
                }

                const baseUsage = (customer.baseline_kw / 24) * slotMultiplier * dayOfWeekFactor;
                const noise = (Math.random() - 0.5) * baseUsage * 0.3;
                const kwh = Math.max(0.01, baseUsage + noise);
                
                usage.push({
                    customerId: customer.id,
                    date: date.toISOString().split('T')[0],
                    hour: hour,
                    slot: slot,
                    kwh: parseFloat(kwh.toFixed(3)),
                });
            }
        }
    }
    return usage;
};

const generateForecast = (historicalData) => {
    const forecast = [];
    for (let i = 0; i < 24; i++) {
        const historicalHourData = historicalData.filter(d => d.hour === i);
        const avgKwh = historicalHourData.reduce((acc, curr) => acc + curr.kwh, 0) / (historicalHourData.length || 1);
        const noise = (Math.random() - 0.5) * avgKwh * 0.15; // 15% noise for forecast
        forecast.push({
            hour: `${i}:00`,
            'کیلووات ساعت پیش‌بینی شده': Math.max(0, parseFloat((avgKwh + noise).toFixed(3))),
        });
    }
    return forecast;
};


const TARIFFS = { "کم‌باری": 800, "میان‌باری": 1200, "اوج بار": 2000 }; // IRR per kWh
const VOLL_RATE = 20000; // Value of Lost Load in IRR per kWh

// --- UI COMPONENTS --- //

const Card = ({ children, className = "" }) => (
    <div className={`bg-white dark:bg-gray-800 shadow-lg rounded-xl p-6 ${className}`}>
        {children}
    </div>
);

const Button = ({ children, onClick, className = "", icon: Icon, variant = "primary" }) => {
    const baseClasses = "flex items-center justify-center px-4 py-2 rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-900";
    const variantClasses = {
        primary: "bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500",
        secondary: "bg-gray-200 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 focus:ring-gray-500",
        danger: "bg-red-600 text-white hover:bg-red-700 focus:ring-red-500",
        ghost: "bg-transparent text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 focus:ring-blue-500"
    };

    return (
        <button onClick={onClick} className={`${baseClasses} ${variantClasses[variant]} ${className}`}>
            {Icon && <Icon className="w-5 h-5 ml-2" />}
            {children}
        </button>
    );
};

const Tab = ({ label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`px-4 py-2 font-medium text-sm rounded-md transition-colors duration-200 ${
            isActive
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
        }`}
    >
        {label}
    </button>
);

const Modal = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl transform transition-all" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-white">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                <div className="p-6 max-h-[80vh] overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
};

// --- DATA & APP STATE --- //

const AppContext = React.createContext(null);

const AppProvider = ({ children }) => {
    const [customers, setCustomers] = useState([]);
    const [usage, setUsage] = useState([]);
    const [drPrograms, setDrPrograms] = useState([]);
    const [campaigns, setCampaigns] = useState([]);
    const [serviceRequests, setServiceRequests] = useState([]);
    const [payments, setPayments] = useState([]);
    const [energyTrades, setEnergyTrades] = useState([]);
    const [marketMatches, setMarketMatches] = useState([]);
    const [wallets, setWallets] = useState([]);
    const [drParticipation, setDrParticipation] = useState([]);
    const [outages, setOutages] = useState([]);
    const [drTriggers, setDrTriggers] = useState([]);
    const [anomalies, setAnomalies] = useState([]);
    const [regionalSettings, setRegionalSettings] = useState({});

    useEffect(() => {
        const generatedCustomers = generateCustomers(80);
        const generatedUsage = generateUsage(generatedCustomers, 60);
        setCustomers(generatedCustomers);
        setUsage(generatedUsage);

        const initialWallets = generatedCustomers.map(c => {
            const postAnte = Math.floor(Math.random() * 20000);
            const campaign = Math.floor(Math.random() * 10000);
            const bill = Math.floor(Math.random() * 50000);
            return {
                customerId: c.id,
                balances: {
                    total: postAnte + campaign + bill,
                    postAnte: postAnte,
                    campaign: campaign,
                    bill: bill,
                },
                history: [
                    { id: 1, type: 'موجودی اولیه', amount: bill, date: new Date().toISOString() },
                    { id: 2, type: 'پاداش کمپین خوش‌آمدگویی', amount: campaign, date: new Date().toISOString() },
                ]
            }
        });
        setWallets(initialWallets);
        
        const initialSettings = REGIONS.reduce((acc, region) => {
            acc[region] = { deliverableEnergy: 1000 + Math.floor(Math.random() * 500), mandatoryTrade: 100 + Math.floor(Math.random() * 200) };
            return acc;
        }, {});
        setRegionalSettings(initialSettings);

        setDrParticipation([
            { customerId: 5002, programId: 1, date: '2025-07-15', kwhSaved: 2.5, reward: 12500 },
            { customerId: 5007, programId: 1, date: '2025-07-22', kwhSaved: 1.8, reward: 9000 },
        ]);
        
        setOutages([
            { id: 1, region: "تهران-میرداماد", affectedCustomers: 120, status: 'در حال بررسی', timestamp: new Date().toISOString(), durationHours: 2.5 },
            { id: 2, region: "شیراز-معالی آباد", affectedCustomers: 45, status: 'حل شده', timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), durationHours: 1.2 },
        ]);

        setDrTriggers([
            { id: 1, name: "موج گرما تهران", condition: { type: 'دما', value: 40, operator: '>' }, action: { type: 'triggerDR', programId: 1 }, status: 'فعال' },
        ]);

        setAnomalies([
            { id: 1, customerId: 5015, date: '2025-08-14', description: "مصرف ۳۰۰٪ بالاتر از میانگین", status: 'پرچم‌گذاری شده' },
            { id: 2, customerId: 5060, date: '2025-08-12', description: "مصرف صفر برای ۴۸ ساعت", status: 'در حال بررسی' },
        ]);

        // Initial mock data
        setDrPrograms([
            { id: 1, name: "کاهش بار تابستان", type: "CPP", region: "تهران-میرداماد", startDate: "2025-07-01", endDate: "2025-08-31", startTime: "14:00", endTime: "18:00", pricing: { cppPrice: 5000 }, status: "فعال", targetClasses: ["تجاری", "صنعتی"] },
            { id: 2, name: "شیفت شب زمستان", type: "TOU", region: "اصفهان-جلفا", startDate: "2025-12-01", endDate: "2026-02-28", startTime: "18:00", endTime: "21:00", pricing: { reward: 1500 }, status: "آینده", targetClasses: [] },
            { id: 3, name: "قیمت‌گذاری روزانه پویا", type: "RTP", region: "تهران-سعادت آباد", startDate: "2025-09-01", endDate: "2025-09-30", startTime: "00:00", endTime: "23:59", pricing: { hourly: Array.from({length: 24}, (_, i) => 800 + Math.floor(Math.random() * 2000) + (i > 16 && i < 22 ? 1500 : 0)) }, status: "فعال", targetClasses: ["هوشمند"] },
        ]);
        setCampaigns([
            { id: 1, name: "کنتور هوشمند نصب کنید!", message: "کنتور خود را به صورت رایگان به هوشمند ارتقا دهید و ۱۰٪ تخفیف در قبض بعدی خود دریافت کنید!", status: "فعال", startDate: "2025-08-01", endDate: "2025-09-30", target: { meterType: "معمولی", regions: [], classes: [] } },
            { id: 2, name: "معرفی پاسخگویی بار تجاری", message: "با برنامه‌های جدید پاسخگویی بار برای کسب‌وکارها آشنا شوید و در هزینه‌ها صرفه‌جویی کنید!", status: "فعال", startDate: "2025-08-15", endDate: "2025-09-15", target: { meterType: null, regions: [], classes: ["تجاری"] } },
        ]);
        setEnergyTrades([
            { id: 1, type: 'offer', customerId: 5002, hour: 15, price: 1800, kwh: 5, timestamp: new Date().toISOString(), status: 'open' },
            { id: 2, type: 'bid', customerId: 5010, hour: 15, price: 1850, kwh: 3, timestamp: new Date().toISOString(), status: 'open' },
            { id: 3, type: 'offer', customerId: 5025, hour: 16, price: 1900, kwh: 10, timestamp: new Date().toISOString(), status: 'open' },
        ]);
        setServiceRequests([
            { id: 1, customerId: 5007, type: "مشکل کنتور", details: "به نظر می‌رسد قرائت کنتور من این ماه به طور غیرعادی بالا است.", status: "ثبت شده", created_at: new Date().toISOString() },
            { id: 2, customerId: 5045, type: "قطعی برق", details: "برق کل خیابان ما قطع است.", status: "در حال بررسی", created_at: new Date().toISOString() },
        ]);
    }, []);

    const value = {
        customers, usage, drPrograms, setDrPrograms, campaigns, setCampaigns,
        serviceRequests, setServiceRequests, payments, setPayments, energyTrades, setEnergyTrades, 
        marketMatches, setMarketMatches, TARIFFS, wallets, setWallets, drParticipation, setDrParticipation,
        outages, setOutages, drTriggers, setDrTriggers, anomalies, setAnomalies, regionalSettings, setRegionalSettings
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// --- ROLE-BASED COMPONENTS --- //

// ** CONSUMER FRONT OFFICE ** //

const TariffDisplay = ({ customer }) => {
    const { drPrograms, TARIFFS, customers } = React.useContext(AppContext);
    
    const isHighUsage = useMemo(() => {
        if (customers.length === 0) return false;
        const avgBaseline = customers.reduce((acc, c) => acc + c.baseline_kw, 0) / customers.length;
        return customer.baseline_kw > avgBaseline;
    }, [customers, customer]);

    const activeDRProgram = drPrograms.find(p => {
        if (p.region !== customer.region || p.status !== 'فعال') {
            return false;
        }
        if (p.targetClasses.length === 0) {
            return true; // Targets everyone in the region
        }
        const targetsSmartMeter = p.targetClasses.includes('هوشمند');
        const isTargetedByClass = p.targetClasses.includes(customer.class);
        const isTargetedAsHighUsage = p.targetClasses.includes('پرمصرف') && isHighUsage;

        return (targetsSmartMeter && customer.meterType === 'هوشمند') || isTargetedByClass || isTargetedAsHighUsage;
    });

    if (activeDRProgram) {
        if (activeDRProgram.type === 'CPP') {
            return (
                <Card>
                    <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">طرح فعال: قیمت‌گذاری زمان اوج بحرانی</h3>
                    <ul className="space-y-2 text-sm">
                        <li className="flex justify-between items-center p-2 bg-red-100 dark:bg-red-900/50 rounded-md">
                            <span className="font-semibold text-red-500">اوج بحرانی ({activeDRProgram.startTime} - {activeDRProgram.endTime})</span>
                            <span className="font-bold">{activeDRProgram.pricing.cppPrice.toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                        </li>
                         <li className="flex justify-between items-center">
                            <span className="font-semibold">اوج بار استاندارد</span>
                            <span className="font-bold">{TARIFFS['اوج بار'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="font-semibold">میان‌باری استاندارد</span>
                            <span className="font-bold">{TARIFFS['میان‌باری'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="font-semibold">کم‌باری استاندارد</span>
                            <span className="font-bold">{TARIFFS['کم‌باری'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                        </li>
                    </ul>
                </Card>
            );
        }

        if (activeDRProgram.type === 'RTP') {
            return (
                <Card>
                    <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">طرح فعال: قیمت‌گذاری آنی</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={activeDRProgram.pricing.hourly.map((price, hour) => ({hour: `${hour}:00`, price}))}>
                            <XAxis dataKey="hour" tick={{fontSize: 10}}/>
                            <YAxis tick={{fontSize: 10}}/>
                            <Tooltip />
                            <Bar dataKey="price" fill="#8884d8" />
                        </BarChart>
                    </ResponsiveContainer>
                </Card>
            );
        }
    }

    // Default TOU Tariff
    return (
        <Card>
            <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">طرح تعرفه شما (زمان استفاده)</h3>
            <ul className="space-y-2 text-sm">
                <li className="flex justify-between items-center">
                    <span className="font-semibold text-red-500">اوج بار (۱۷:۰۰ - ۲۲:۰۰)</span>
                    <span className="font-bold">{TARIFFS['اوج بار'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                </li>
                <li className="flex justify-between items-center">
                    <span className="font-semibold text-yellow-500">میان‌باری (۷:۰۰ - ۱۷:۰۰)</span>
                    <span className="font-bold">{TARIFFS['میان‌باری'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                </li>
                <li className="flex justify-between items-center">
                    <span className="font-semibold text-green-500">کم‌باری (۲۲:۰۰ - ۷:۰۰)</span>
                    <span className="font-bold">{TARIFFS['کم‌باری'].toLocaleString('fa-IR')} ریال/کیلووات ساعت</span>
                </li>
            </ul>
        </Card>
    );
};

const ConsumerDashboard = ({ customer }) => {
    const { usage, customers } = React.useContext(AppContext);

    const customerUsage = useMemo(() => 
        usage.filter(u => u.customerId === customer.id),
    [usage, customer.id]);
    
    const recentUsageByDay = useMemo(() => {
        const last30Days = [...new Array(30)].map((_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - i);
            return d.toISOString().split('T')[0];
        }).reverse();

        return last30Days.map(date => {
            const dayUsage = customerUsage.filter(u => u.date === date);
            return {
                date,
                'کم‌باری': dayUsage.filter(u => u.slot === 'کم‌باری').reduce((acc, curr) => acc + curr.kwh, 0),
                'میان‌باری': dayUsage.filter(u => u.slot === 'میان‌باری').reduce((acc, curr) => acc + curr.kwh, 0),
                'اوج بار': dayUsage.filter(u => u.slot === 'اوج بار').reduce((acc, curr) => acc + curr.kwh, 0),
            };
        });
    }, [customerUsage]);
    
    const totalUsageLast30Days = recentUsageByDay.reduce((acc, day) => acc + day['کم‌باری'] + day['میان‌باری'] + day['اوج بار'], 0);
    const estimatedBill = totalUsageLast30Days * ((TARIFFS['کم‌باری'] + TARIFFS['میان‌باری'] + TARIFFS['اوج بار'])/3);

    const forecastData = useMemo(() => generateForecast(customerUsage), [customerUsage]);

    const rankingData = useMemo(() => {
        if (!customers || customers.length === 0 || !usage || usage.length === 0) {
            return { overall: 'N/A', regional: 'N/A', class: 'N/A', regionalTotal: 0, classTotal: 0, overallTotal: 0 };
        }

        const last30Days = new Date();
        last30Days.setDate(last30Days.getDate() - 30);
        const last30DaysISO = last30Days.toISOString().split('T')[0];

        const recentUsage = usage.filter(u => u.date >= last30DaysISO);

        const totalUsageByCustomer = recentUsage.reduce((acc, u) => {
            acc[u.customerId] = (acc[u.customerId] || 0) + u.kwh;
            return acc;
        }, {});

        const customersWithUsage = customers.map(c => ({
            ...c,
            totalKwh: totalUsageByCustomer[c.id] || 0
        })).sort((a, b) => b.totalKwh - a.totalKwh);

        const regionalCustomers = customersWithUsage.filter(c => c.region === customer.region);
        const regionalRank = regionalCustomers.findIndex(c => c.id === customer.id) + 1;

        const classCustomers = customersWithUsage.filter(c => c.class === customer.class);
        const classRank = classCustomers.findIndex(c => c.id === customer.id) + 1;
        
        const overallRank = customersWithUsage.findIndex(c => c.id === customer.id) + 1;

        return {
            overall: overallRank,
            regional: regionalRank,
            class: classRank,
            overallTotal: customersWithUsage.length,
            regionalTotal: regionalCustomers.length,
            classTotal: classCustomers.length
        };
    }, [customers, usage, customer]);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">مصرف اخیر (۳۰ روز گذشته)</h3>
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={recentUsageByDay}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#4A5568" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '0.5rem' }} />
                        <Legend />
                        <Line type="monotone" dataKey="کم‌باری" stackId="1" stroke="#34D399" dot={false} />
                        <Line type="monotone" dataKey="میان‌باری" stackId="1" stroke="#FBBF24" dot={false} />
                        <Line type="monotone" dataKey="اوج بار" stackId="1" stroke="#F87171" dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </Card>
            <div className="space-y-6">
                <Card>
                    <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">صورتحساب تخمینی</h3>
                    <p className="text-3xl font-bold text-blue-500">{estimatedBill.toLocaleString('fa-IR')} ریال</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">برای ۳۰ روز گذشته</p>
                </Card>
                <TariffDisplay customer={customer} />
                 <Card>
                    <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">رتبه مصرف شما</h3>
                    <ul className="space-y-3 text-sm">
                        <li className="flex justify-between items-center">
                            <span className="font-semibold">در میان مشترکین هم‌کلاس ({customer.class})</span>
                            <span className="font-bold text-lg text-blue-500">{rankingData.class} از {rankingData.classTotal}</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="font-semibold">در منطقه {customer.region}</span>
                            <span className="font-bold text-lg text-blue-500">{rankingData.regional} از {rankingData.regionalTotal}</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="font-semibold">در کل کشور</span>
                            <span className="font-bold text-lg text-blue-500">{rankingData.overall} از {rankingData.overallTotal}</span>
                        </li>
                    </ul>
                </Card>
            </div>
            <Card className="lg:col-span-3">
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">پیش‌بینی ۲۴ ساعته بار شما</h3>
                 <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={forecastData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#4A5568" />
                        <XAxis dataKey="hour" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '0.5rem' }} />
                        <Legend />
                        <Line type="monotone" dataKey="کیلووات ساعت پیش‌بینی شده" stroke="#8884d8" dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </Card>
        </div>
    );
};

const ConsumerBilling = ({ customer }) => {
    const { usage, payments, setPayments } = React.useContext(AppContext);
    
    const billData = useMemo(() => {
        const last60DaysUsage = usage.filter(u => u.customerId === customer.id);
        const totals = last60DaysUsage.reduce((acc, u) => {
            acc[u.slot] = (acc[u.slot] || 0) + u.kwh;
            return acc;
        }, {});

        return Object.keys(TARIFFS).map(slot => ({
            slot,
            kwh: (totals[slot] || 0).toFixed(2),
            rate: TARIFFS[slot],
            cost: ((totals[slot] || 0) * TARIFFS[slot]).toFixed(0)
        }));
    }, [usage, customer.id]);

    const totalBill = billData.reduce((acc, item) => acc + parseInt(item.cost), 0);
    const customerPayments = payments.filter(p => p.customerId === customer.id);

    const handlePayment = () => {
        const newPayment = {
            id: payments.length + 1,
            customerId: customer.id,
            amount: totalBill,
            date: new Date().toISOString().split('T')[0],
            method: "درگاه آنلاین (شبیه‌سازی شده)"
        };
        setPayments([...payments, newPayment]);
        alert("پرداخت مبلغ " + totalBill.toLocaleString('fa-IR') + " ریال با موفقیت شبیه‌سازی شد!");
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">صورتحساب فعلی (۶۰ روز گذشته)</h3>
                <table className="w-full text-right">
                    <thead>
                        <tr className="border-b dark:border-gray-700">
                            <th className="p-2">بازه زمانی</th>
                            <th className="p-2 text-left">مصرف (کیلووات ساعت)</th>
                            <th className="p-2 text-left">نرخ (ریال)</th>
                            <th className="p-2 text-left">هزینه (ریال)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {billData.map(item => (
                            <tr key={item.slot} className="border-b dark:border-gray-700">
                                <td className="p-2 font-medium">{item.slot}</td>
                                <td className="p-2 text-left">{parseFloat(item.kwh).toLocaleString('fa-IR')}</td>
                                <td className="p-2 text-left">{item.rate.toLocaleString('fa-IR')}</td>
                                <td className="p-2 text-left">{parseInt(item.cost).toLocaleString('fa-IR')}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr className="font-bold">
                            <td className="p-2" colSpan="3">مبلغ قابل پرداخت</td>
                            <td className="p-2 text-left text-xl">{totalBill.toLocaleString('fa-IR')}</td>
                        </tr>
                    </tfoot>
                </table>
                <Button onClick={handlePayment} className="w-full mt-6" icon={DollarSign}>پرداخت (شبیه‌سازی شده)</Button>
            </Card>
            <Card>
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">تاریخچه پرداخت</h3>
                {customerPayments.length > 0 ? (
                     <ul className="space-y-3">
                        {customerPayments.map(p => (
                            <li key={p.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                                <div>
                                    <p className="font-semibold">{p.method}</p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">{new Date(p.date).toLocaleDateString('fa-IR')}</p>
                                </div>
                                <p className="font-bold text-green-500">{p.amount.toLocaleString('fa-IR')} ریال</p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">تاریخچه پرداختی یافت نشد.</p>
                )}
            </Card>
        </div>
    );
};

const ConsumerEnergyTrading = ({ customer }) => {
    const { energyTrades, setEnergyTrades, marketMatches, regionalSettings } = React.useContext(AppContext);
    const [tradeType, setTradeType] = useState('bid');
    const [kwh, setKwh] = useState(1);
    const [price, setPrice] = useState(1500);
    const [hour, setHour] = useState(new Date().getHours() + 1);

    const currentRegionSettings = regionalSettings[customer.region];

    const handleSubmit = () => {
        if (kwh <= 0 || price <= 0) {
            alert("لطفاً مقدار کیلووات ساعت و قیمت معتبر وارد کنید.");
            return;
        }
        const newTrade = {
            id: energyTrades.length + 1,
            type: tradeType,
            customerId: customer.id,
            hour: hour,
            price: parseFloat(price),
            kwh: parseFloat(kwh),
            timestamp: new Date().toISOString(),
            status: 'open'
        };
        setEnergyTrades([...energyTrades, newTrade]);
        alert(`پیشنهاد ${tradeType === 'bid' ? 'خرید' : 'فروش'} برای ساعت ${hour}:00 با موفقیت ثبت شد!`);
    };
    
    const customerTrades = energyTrades.filter(t => t.customerId === customer.id);
    const openTrades = energyTrades.filter(t => t.status === 'open' && t.customerId !== customer.id);
    const customerMatches = marketMatches.filter(m => m.buyerId === customer.id || m.sellerId === customer.id);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-3">
                <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">اطلاعات بازار منطقه: {customer.region}</h3>
                <div className="flex justify-around text-center">
                    <div>
                        <p className="text-gray-500">انرژی قابل تحویل</p>
                        <p className="text-2xl font-bold">{currentRegionSettings?.deliverableEnergy.toLocaleString('fa-IR')} kWh</p>
                    </div>
                    <div>
                        <p className="text-gray-500">حجم معاملات اجباری</p>
                        <p className="text-2xl font-bold">{currentRegionSettings?.mandatoryTrade.toLocaleString('fa-IR')} kWh</p>
                    </div>
                </div>
            </Card>
            <Card className="lg:col-span-1">
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">ثبت پیشنهاد (بازار روز-آینده)</h3>
                <div className="flex bg-gray-200 dark:bg-gray-700 rounded-lg p-1 mb-4">
                    <button onClick={() => setTradeType('bid')} className={`w-1/2 p-2 rounded-md font-semibold text-sm ${tradeType === 'bid' ? 'bg-blue-600 text-white' : ''}`}>خرید (تقاضا)</button>
                    <button onClick={() => setTradeType('offer')} className={`w-1/2 p-2 rounded-md font-semibold text-sm ${tradeType === 'offer' ? 'bg-red-600 text-white' : ''}`}>فروش (عرضه)</button>
                </div>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">ساعت (برای ۲۴ ساعت آینده)</label>
                        <select value={hour} onChange={e => setHour(parseInt(e.target.value))} className="mt-1 block w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm py-2 px-3">
                            {Array.from({length: 24}, (_, i) => <option key={i} value={i}>{`${i}:00`}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">مقدار (کیلووات ساعت)</label>
                        <input type="number" value={kwh} onChange={e => setKwh(e.target.value)} className="mt-1 block w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">قیمت (ریال/کیلووات ساعت)</label>
                        <input type="number" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 block w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <Button onClick={handleSubmit} className="w-full" icon={ArrowRight}>ثبت پیشنهاد {tradeType === 'bid' ? 'خرید' : 'فروش'}</Button>
                </div>
            </Card>
            <Card className="lg:col-span-2">
                <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">فعالیت بازار</h3>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <h4 className="font-semibold text-center text-green-500">تقاضاها (خریداران)</h4>
                        <div className="h-48 overflow-y-auto p-2 border dark:border-gray-600 rounded-md">
                            {openTrades.filter(t => t.type === 'bid').sort((a,b) => b.price - a.price).map(t => (
                                <div key={t.id} className="flex justify-between text-sm p-1">
                                    <span>{t.kwh} kWh @ {t.hour}:00</span>
                                    <span className="font-bold">{t.price.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div>
                        <h4 className="font-semibold text-center text-red-500">عرضه‌ها (فروشندگان)</h4>
                        <div className="h-48 overflow-y-auto p-2 border dark:border-gray-600 rounded-md">
                            {openTrades.filter(t => t.type === 'offer').sort((a,b) => a.price - b.price).map(t => (
                                <div key={t.id} className="flex justify-between text-sm p-1">
                                    <span>{t.kwh} kWh @ {t.hour}:00</span>
                                    <span className="font-bold">{t.price.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="mt-4">
                     <h4 className="font-semibold mb-2">تاریخچه معاملات من</h4>
                     <div className="h-40 overflow-y-auto p-2 border dark:border-gray-600 rounded-md">
                         {[...customerTrades, ...customerMatches].sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp)).map((item, idx) => (
                            <div key={idx} className={`flex justify-between items-center p-2 rounded-md mb-2 text-sm ${item.buyerId ? 'bg-gray-100 dark:bg-gray-700' : (item.type === 'bid' ? 'bg-green-100 dark:bg-green-900' : 'bg-red-100 dark:bg-red-900')}`}>
                                {item.buyerId ? (
                                    <>
                                        <span>تطبیق: {item.kwh} kWh @ {item.price.toLocaleString()}</span>
                                        <span className={`font-bold ${item.buyerId === customer.id ? 'text-green-600' : 'text-red-600'}`}>{item.buyerId === customer.id ? 'خرید' : 'فروش'}</span>
                                    </>
                                ) : (
                                    <>
                                        <span>{item.type === 'bid' ? 'تقاضا' : 'عرضه'}: {item.kwh} kWh @ {item.price.toLocaleString()}</span>
                                        <span className="font-bold">{item.status === 'open' ? 'باز' : 'تطبیق یافته'}</span>
                                    </>
                                )}
                            </div>
                         ))}
                     </div>
                </div>
            </Card>
        </div>
    );
};

const ConsumerServiceRequests = ({ customer }) => {
    const { serviceRequests, setServiceRequests } = React.useContext(AppContext);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newRequest, setNewRequest] = useState({ type: 'مشکل کنتور', details: '' });

    const customerRequests = serviceRequests.filter(r => r.customerId === customer.id);

    const handleSave = () => {
        const request = {
            id: serviceRequests.length + 1,
            customerId: customer.id,
            ...newRequest,
            status: 'ثبت شده',
            created_at: new Date().toISOString()
        };
        setServiceRequests([...serviceRequests, request]);
        setIsModalOpen(false);
        setNewRequest({ type: 'مشکل کنتور', details: '' });
        alert('درخواست خدمات با موفقیت ثبت شد!');
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'ثبت شده': return 'bg-blue-200 text-blue-800';
            case 'در حال بررسی': return 'bg-yellow-200 text-yellow-800';
            case 'حل شده': return 'bg-green-200 text-green-800';
            case 'بسته شده': return 'bg-gray-200 text-gray-800';
            default: return 'bg-gray-200 text-gray-800';
        }
    };

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">درخواست‌های خدمات من</h3>
                <Button onClick={() => setIsModalOpen(true)} icon={PlusCircle}>درخواست جدید</Button>
            </div>
            <div className="space-y-4">
                {customerRequests.length > 0 ? customerRequests.map(req => (
                    <div key={req.id} className="p-4 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-bold text-lg">{req.type}</p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    تاریخ درخواست: {new Date(req.created_at).toLocaleDateString('fa-IR')}
                                </p>
                            </div>
                            <span className={`px-3 py-1 text-sm font-bold rounded-full ${getStatusColor(req.status)}`}>
                                {req.status}
                            </span>
                        </div>
                        <p className="mt-2 text-gray-700 dark:text-gray-300">{req.details}</p>
                    </div>
                )) : (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">شما هیچ درخواست خدماتی ندارید.</p>
                )}
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="ایجاد درخواست خدمات جدید">
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">نوع درخواست</label>
                        <select value={newRequest.type} onChange={e => setNewRequest({...newRequest, type: e.target.value})} className="mt-1 block w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600">
                            <option>مشکل کنتور</option>
                            <option>قطعی برق</option>
                            <option>سوال در مورد قبض</option>
                            <option>خدمات جدید</option>
                            <option>سایر</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">جزئیات</label>
                        <textarea rows="4" value={newRequest.details} onChange={e => setNewRequest({...newRequest, details: e.target.value})} className="mt-1 block w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" placeholder="لطفاً جزئیات بیشتری ارائه دهید..."></textarea>
                    </div>
                    <Button onClick={handleSave} className="w-full">ثبت درخواست</Button>
                </div>
            </Modal>
        </Card>
    );
};

const ConsumerDREvents = ({ customer }) => {
    const { drPrograms, customers } = React.useContext(AppContext);
    const [optedIn, setOptedIn] = useState([]);

    const isHighUsage = useMemo(() => {
        if (customers.length === 0) return false;
        const avgBaseline = customers.reduce((acc, c) => acc + c.baseline_kw, 0) / customers.length;
        return customer.baseline_kw > avgBaseline;
    }, [customers, customer]);
    
    const availablePrograms = drPrograms.filter(p => {
        if (p.region !== customer.region || p.status === 'منقضی شده') {
            return false;
        }
        if (p.targetClasses.length === 0) {
            return true;
        }
        const targetsSmartMeter = p.targetClasses.includes('هوشمند');
        const isTargetedByClass = p.targetClasses.includes(customer.class);
        const isTargetedAsHighUsage = p.targetClasses.includes('پرمصرف') && isHighUsage;

        return (targetsSmartMeter && customer.meterType === 'هوشمند') || isTargetedByClass || isTargetedAsHighUsage;
    });
    
    const handleOptIn = (programId) => {
        setOptedIn([...optedIn, programId]);
    };

    return (
        <Card>
            <h3 className="text-xl font-bold mb-4">رویدادهای پاسخگویی بار در منطقه شما</h3>
            <div className="space-y-4">
                {availablePrograms.length > 0 ? availablePrograms.map(p => (
                    <div key={p.id} className="p-4 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-bold text-lg">{p.name} ({p.type})</p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    پاداش: {(p.pricing.reward || p.pricing.cppPrice || 'متغیر').toLocaleString('fa-IR')} ریال به ازای هر کیلووات ساعت صرفه‌جویی
                                </p>
                            </div>
                            <Button 
                                onClick={() => handleOptIn(p.id)}
                                disabled={optedIn.includes(p.id)}
                                variant={optedIn.includes(p.id) ? 'secondary' : 'primary'}
                            >
                                {optedIn.includes(p.id) ? 'عضو شده' : 'عضویت'}
                            </Button>
                        </div>
                        <p className="mt-2 text-gray-700 dark:text-gray-300">
                            این برنامه از تاریخ {p.startDate} تا {p.endDate} بین ساعات {p.startTime} - {p.endTime} اجرا می‌شود.
                        </p>
                        {p.type === 'RTP' && (
                            <div className="mt-4">
                                <h4 className="font-semibold mb-2">قیمت‌های ساعتی (ریال/کیلووات ساعت)</h4>
                                <ResponsiveContainer width="100%" height={150}>
                                    <BarChart data={p.pricing.hourly.map((price, hour) => ({hour: `${hour}:00`, price}))}>
                                        <XAxis dataKey="hour" tick={{fontSize: 10}}/>
                                        <YAxis tick={{fontSize: 10}}/>
                                        <Tooltip />
                                        <Bar dataKey="price" fill="#8884d8" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                )) : (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">در حال حاضر هیچ برنامه پاسخگویی بار فعالی در منطقه شما وجود ندارد.</p>
                )}
            </div>
        </Card>
    );
};

const ConsumerCampaigns = ({ customer }) => {
    const { campaigns } = React.useContext(AppContext);

    const targetedCampaigns = campaigns.filter(c => {
        const target = c.target;
        if (target.meterType && customer.meterType !== target.meterType) return false;
        if (target.classes.length > 0 && !target.classes.includes(customer.class)) return false;
        if (target.regions.length > 0 && !target.regions.includes(customer.region)) return false;
        return true;
    });

    return (
        <Card>
            <h3 className="text-xl font-bold mb-4">پیشنهادها و کمپین‌های ویژه برای شما</h3>
            <div className="space-y-4">
                {targetedCampaigns.length > 0 ? targetedCampaigns.map(c => (
                    <div key={c.id} className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800">
                        <p className="font-bold text-lg text-blue-800 dark:text-blue-300">{c.name}</p>
                        <p className="mt-2 text-gray-700 dark:text-gray-300">{c.message}</p>
                        <p className="text-sm mt-2 text-gray-500">معتبر از {c.startDate} تا {c.endDate}</p>
                    </div>
                )) : (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">در حال حاضر هیچ کمپین ویژه‌ای برای شما وجود ندارد.</p>
                )}
            </div>
        </Card>
    );
};

const ConsumerWallet = ({ customer }) => {
    const { wallets } = React.useContext(AppContext);
    const wallet = wallets.find(w => w.customerId === customer.id);

    if (!wallet) return <Card><p>اطلاعات کیف پول در دسترس نیست.</p></Card>;

    return (
        <Card>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <h3 className="text-lg font-bold mb-2 text-gray-800 dark:text-white">موجودی کل</h3>
                    <p className="text-4xl font-bold text-green-500">{wallet.balances.total.toLocaleString('fa-IR')} ریال</p>
                    <ul className="space-y-2 mt-4 text-sm border-t pt-4 dark:border-gray-700">
                        <li className="flex justify-between"><span>موجودی بازار (Post-Ante):</span> <strong>{wallet.balances.postAnte.toLocaleString('fa-IR')} ریال</strong></li>
                        <li className="flex justify-between"><span>اعتبار کمپین:</span> <strong>{wallet.balances.campaign.toLocaleString('fa-IR')} ریال</strong></li>
                        <li className="flex justify-between"><span>موجودی حساب (قبض):</span> <strong>{wallet.balances.bill.toLocaleString('fa-IR')} ریال</strong></li>
                    </ul>
                </div>
                <div>
                    <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">تاریخچه تراکنش‌ها</h3>
                    <div className="overflow-y-auto h-64">
                        <table className="w-full text-right">
                            <thead><tr className="border-b dark:border-gray-700"><th className="p-2">تاریخ</th><th className="p-2">توضیحات</th><th className="p-2 text-left">مبلغ (ریال)</th></tr></thead>
                            <tbody>
                                {wallet.history.map(tx => (
                                    <tr key={tx.id} className="border-b dark:border-gray-700">
                                        <td className="p-2 text-sm">{new Date(tx.date).toLocaleDateString('fa-IR')}</td>
                                        <td className="p-2">{tx.type}</td>
                                        <td className={`p-2 text-left font-semibold ${tx.amount >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                            {tx.amount.toLocaleString('fa-IR')}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </Card>
    );
};


const ConsumerView = ({ customer }) => {
    const [activeTab, setActiveTab] = useState('داشبورد');
    
    let tabs = ['داشبورد', 'صورتحساب و پرداخت', 'کیف پول', 'رویدادهای پاسخگویی بار', 'کمپین‌ها', 'درخواست خدمات'];
    if (customer.meterType === 'هوشمند') {
        tabs.splice(5, 0, 'تجارت انرژی');
    }

    const renderContent = () => {
        switch (activeTab) {
            case 'داشبورد': return <ConsumerDashboard customer={customer} />;
            case 'صورتحساب و پرداخت': return <ConsumerBilling customer={customer} />;
            case 'کیف پول': return <ConsumerWallet customer={customer} />;
            case 'رویدادهای پاسخگویی بار': return <ConsumerDREvents customer={customer} />;
            case 'کمپین‌ها': return <ConsumerCampaigns customer={customer} />;
            case 'تجارت انرژی': return <ConsumerEnergyTrading customer={customer} />;
            case 'درخواست خدمات': return <ConsumerServiceRequests customer={customer} />;
            default: return <Card><p>{activeTab} به زودی...</p></Card>;
        }
    };

    return (
        <div>
            <div className="mb-6">
                <div className="flex items-center space-x-4 space-x-reverse overflow-x-auto pb-2">
                    {tabs.map(tab => (
                        <Tab key={tab} label={tab} isActive={activeTab === tab} onClick={() => setActiveTab(tab)} />
                    ))}
                </div>
            </div>
            {renderContent()}
        </div>
    );
};

// ** ADMIN & BACK OFFICE ** //
const AdminDashboard = () => {
    const { customers, usage } = React.useContext(AppContext);

    const analyticsData = useMemo(() => {
        const smartMeterCount = customers.filter(c => c.meterType === 'هوشمند').length;
        
        const usageByClass = CUSTOMER_CLASSES.reduce((acc, c) => ({...acc, [c]: 0}), {});
        const customerIdsByClass = customers.reduce((acc, cust) => {
            if (!acc[cust.class]) acc[cust.class] = [];
            acc[cust.class].push(cust.id);
            return acc;
        }, {});

        usage.forEach(u => {
            const customer = customers.find(c => c.id === u.customerId);
            if (customer) {
                usageByClass[customer.class] += u.kwh;
            }
        });

        const pieData = Object.keys(usageByClass).map(key => ({ name: key, value: usageByClass[key] }));

        const hourlyLoadByClass = Array.from({ length: 24 }, (_, hour) => {
            const data = { hour: `${hour}:00` };
            CUSTOMER_CLASSES.forEach(c_class => {
                const classCustomerIds = new Set(customerIdsByClass[c_class]);
                const classUsage = usage.filter(u => classCustomerIds.has(u.customerId));
                const hourlyUsage = classUsage.filter(u => u.hour === hour);
                const avgKwh = hourlyUsage.reduce((acc, u) => acc + u.kwh, 0) / (classCustomerIds.size || 1);
                data[c_class] = parseFloat(avgKwh.toFixed(3));
            });
            return data;
        });
        
        const systemForecast = generateForecast(usage).map((d, i) => ({
            ...hourlyLoadByClass[i],
            'پیش‌بینی': d['کیلووات ساعت پیش‌بینی شده']
        }));


        return { smartMeterCount, pieData, systemForecast };
    }, [customers, usage]);
    
    const { smartMeterCount, pieData, systemForecast } = analyticsData;
    const COLORS = ['#0088FE', '#00C49F', '#FFBB28'];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="grid grid-cols-2 gap-6">
                 <Card>
                    <h3 className="font-bold text-gray-500 dark:text-gray-400">تعداد کل مشترکین</h3>
                    <p className="text-3xl font-bold">{customers.length}</p>
                </Card>
                <Card>
                    <h3 className="font-bold text-gray-500 dark:text-gray-400">کنتورهای هوشمند</h3>
                    <p className="text-3xl font-bold">{smartMeterCount} <span className="text-lg">({((smartMeterCount / customers.length) * 100).toFixed(0)}%)</span></p>
                </Card>
                <Card className="col-span-2">
                    <h3 className="text-lg font-bold mb-4">مصرف بر اساس کلاس مشترکین</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                            <Pie data={pieData} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} outerRadius={80} fill="#8884d8" dataKey="value">
                                {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                </Card>
            </div>
            <Card>
                <h3 className="text-lg font-bold mb-4">پروفایل بار سیستم و پیش‌بینی ۲۴ ساعته</h3>
                <ResponsiveContainer width="100%" height={350}>
                    <LineChart data={systemForecast}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#4A5568" />
                        <XAxis dataKey="hour" label={{ value: 'ساعت روز', position: 'insideBottom', offset: -5 }} tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis label={{ value: 'متوسط کیلووات ساعت', angle: -90, position: 'insideLeft' }} tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '0.5rem' }} />
                        <Legend />
                        <Line type="monotone" dataKey="مسکونی" stroke={COLORS[0]} dot={false} />
                        <Line type="monotone" dataKey="تجاری" stroke={COLORS[1]} dot={false} />
                        <Line type="monotone" dataKey="صنعتی" stroke={COLORS[2]} dot={false} />
                        <Line type="monotone" dataKey="پیش‌بینی" stroke="#FF5733" strokeDasharray="5 5" dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </Card>
        </div>
    );
};

const DRProgramDesigner = () => {
    const { drPrograms, setDrPrograms } = React.useContext(AppContext);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newProgram, setNewProgram] = useState({ 
        name: '', type: 'TOU', region: REGIONS[0], 
        startDate: '', endDate: '', startTime: '14:00', endTime: '18:00',
        pricing: { reward: 1500, cppPrice: 5000, hourly: Array.from({length: 24}, () => 1000) }, 
        status: 'آینده',
        targetClasses: []
    });

    const handleSave = () => {
        setDrPrograms([...drPrograms, { ...newProgram, id: drPrograms.length + 1 }]);
        setIsModalOpen(false);
    };
    
    const handleRtpPriceChange = (hour, value) => {
        const newHourlyPrices = [...newProgram.pricing.hourly];
        newHourlyPrices[hour] = parseInt(value, 10) || 0;
        setNewProgram({...newProgram, pricing: {...newProgram.pricing, hourly: newHourlyPrices}});
    };
    
    const handleTargetClassChange = (className) => {
        const currentClasses = newProgram.targetClasses;
        const newClasses = currentClasses.includes(className) 
            ? currentClasses.filter(c => c !== className)
            : [...currentClasses, className];
        setNewProgram({...newProgram, targetClasses: newClasses});
    };

    const renderPricingInputs = () => {
        switch (newProgram.type) {
            case 'CPP':
                return <div><label className="block text-sm font-medium">قیمت اوج بحرانی (ریال/کیلووات ساعت)</label><input type="number" value={newProgram.pricing.cppPrice} onChange={e => setNewProgram({...newProgram, pricing: {...newProgram.pricing, cppPrice: e.target.value}})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>;
            case 'RTP':
                return <div className="p-2 border rounded dark:border-gray-600">
                    <h4 className="font-semibold mb-2">قیمت‌های آنی (ریال/کیلووات ساعت) برای هر ساعت</h4>
                    <div className="grid grid-cols-6 gap-2">
                        {newProgram.pricing.hourly.map((price, hour) => (
                            <div key={hour}>
                                <label className="text-xs">{`${hour}:00`}</label>
                                <input type="number" value={price} onChange={e => handleRtpPriceChange(hour, e.target.value)} className="w-full p-1 border rounded dark:bg-gray-700 dark:border-gray-600 text-sm" />
                            </div>
                        ))}
                    </div>
                </div>;
            default: // TOU, DB
                return <div><label className="block text-sm font-medium">پاداش (ریال/کیلووات ساعت)</label><input type="number" value={newProgram.pricing.reward} onChange={e => setNewProgram({...newProgram, pricing: {...newProgram.pricing, reward: e.target.value}})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>;
        }
    };

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">طراح برنامه پاسخگویی بار</h3>
                <Button onClick={() => setIsModalOpen(true)} icon={PlusCircle}>ایجاد برنامه جدید</Button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-right">
                    <thead><tr className="border-b dark:border-gray-700"><th className="p-2">نام</th><th className="p-2">نوع</th><th className="p-2">منطقه</th><th className="p-2">کلاس هدف</th><th className="p-2">وضعیت</th><th className="p-2">عملیات</th></tr></thead>
                    <tbody>
                        {drPrograms.map(p => (
                            <tr key={p.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                                <td className="p-2 font-medium">{p.name}</td><td>{p.type}</td><td>{p.region}</td>
                                <td>{p.targetClasses.length > 0 ? p.targetClasses.join(', ') : 'همه'}</td>
                                <td><span className={`px-2 py-1 text-xs font-bold rounded-full ${p.status === 'فعال' ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'}`}>{p.status}</span></td>
                                <td><Button variant="ghost" icon={Trash2} onClick={() => setDrPrograms(drPrograms.filter(prog => prog.id !== p.id))}></Button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="ایجاد برنامه پاسخگویی بار جدید">
                <div className="space-y-4">
                    <input type="text" placeholder="نام برنامه" value={newProgram.name} onChange={e => setNewProgram({...newProgram, name: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" />
                    <div className="grid grid-cols-2 gap-4">
                        <select value={newProgram.type} onChange={e => setNewProgram({...newProgram, type: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"><option>TOU</option><option>RTP</option><option>CPP</option><option>DB</option></select>
                        <select value={newProgram.region} onChange={e => setNewProgram({...newProgram, region: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600">{REGIONS.map(r => <option key={r}>{r}</option>)}</select>
                    </div>
                    <div>
                        <label className="font-medium">کلاس مشترکین هدف</label>
                        <div className="flex space-x-4 space-x-reverse mt-1">
                            {[...CUSTOMER_CLASSES, "پرمصرف", "هوشمند"].map(c => <label key={c}><input type="checkbox" checked={newProgram.targetClasses.includes(c)} onChange={() => handleTargetClassChange(c)} className="ml-2" /> {c}</label>)}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label>تاریخ شروع</label><input type="date" value={newProgram.startDate} onChange={e => setNewProgram({...newProgram, startDate: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                        <div><label>تاریخ پایان</label><input type="date" value={newProgram.endDate} onChange={e => setNewProgram({...newProgram, endDate: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                    </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div><label>زمان شروع</label><input type="time" value={newProgram.startTime} onChange={e => setNewProgram({...newProgram, startTime: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                        <div><label>زمان پایان</label><input type="time" value={newProgram.endTime} onChange={e => setNewProgram({...newProgram, endTime: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                    </div>
                    {renderPricingInputs()}
                    <Button onClick={handleSave} className="w-full">ذخیره برنامه</Button>
                </div>
            </Modal>
        </Card>
    );
};

const CampaignManager = () => {
    const { campaigns, setCampaigns } = React.useContext(AppContext);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newCampaign, setNewCampaign] = useState({ name: '', message: '', startDate: '', endDate: '', target: { meterType: null, regions: [], classes: [] } });

    const handleTargetChange = (category, value) => {
        const currentTargets = newCampaign.target[category];
        if (Array.isArray(currentTargets)) {
            const newTargets = currentTargets.includes(value) ? currentTargets.filter(item => item !== value) : [...currentTargets, value];
            setNewCampaign({ ...newCampaign, target: { ...newCampaign.target, [category]: newTargets } });
        } else {
             setNewCampaign({ ...newCampaign, target: { ...newCampaign.target, [category]: value } });
        }
    };

    const handleSave = () => {
        setCampaigns([...campaigns, { ...newCampaign, id: campaigns.length + 1, status: 'فعال' }]);
        setIsModalOpen(false);
        setNewCampaign({ name: '', message: '', startDate: '', endDate: '', target: { meterType: null, regions: [], classes: [] } });
    };

    const formatTarget = (target) => {
        let parts = [];
        if (target.meterType) parts.push(`نوع کنتور: ${target.meterType}`);
        if (target.classes.length > 0) parts.push(`کلاس: ${target.classes.join(', ')}`);
        if (target.regions.length > 0) parts.push(`منطقه: ${target.regions.join(', ')}`);
        if (parts.length === 0) return "همه مشترکین";
        return parts.join('; ');
    };

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">مدیریت کمپین‌ها</h3>
                <Button onClick={() => setIsModalOpen(true)} icon={PlusCircle}>کمپین جدید</Button>
            </div>
            <div className="space-y-4">
                {campaigns.map(c => (
                    <div key={c.id} className="p-4 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between items-start">
                            <p className="font-bold text-lg">{c.name}</p>
                            <span className="px-3 py-1 text-sm font-bold rounded-full bg-green-200 text-green-800">{c.status}</span>
                        </div>
                        <p className="mt-2 text-gray-700 dark:text-gray-300">{c.message}</p>
                        <p className="mt-2 text-sm text-gray-500">فعال از {c.startDate} تا {c.endDate}</p>
                        <p className="mt-2 text-sm text-blue-600 dark:text-blue-400 font-semibold">جامعه هدف: {formatTarget(c.target)}</p>
                    </div>
                ))}
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="ایجاد کمپین جدید">
                <div className="space-y-4">
                    <input type="text" placeholder="نام کمپین" value={newCampaign.name} onChange={e => setNewCampaign({...newCampaign, name: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" />
                    <textarea rows="3" placeholder="پیام" value={newCampaign.message} onChange={e => setNewCampaign({...newCampaign, message: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" />
                     <div className="grid grid-cols-2 gap-4">
                        <div><label>تاریخ شروع</label><input type="date" value={newCampaign.startDate} onChange={e => setNewCampaign({...newCampaign, startDate: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                        <div><label>تاریخ پایان</label><input type="date" value={newCampaign.endDate} onChange={e => setNewCampaign({...newCampaign, endDate: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" /></div>
                    </div>
                    <div className="space-y-3">
                        <h4 className="font-semibold">گزینه‌های هدف‌گیری</h4>
                        <div>
                            <label className="font-medium">نوع کنتور</label>
                            <div className="flex space-x-4 space-x-reverse mt-1">
                                <label><input type="radio" name="meterType" checked={newCampaign.target.meterType === null} onChange={() => handleTargetChange('meterType', null)} /> همه</label>
                                <label><input type="radio" name="meterType" value="هوشمند" checked={newCampaign.target.meterType === 'هوشمند'} onChange={() => handleTargetChange('meterType', 'هوشمند')} /> هوشمند</label>
                                <label><input type="radio" name="meterType" value="معمولی" checked={newCampaign.target.meterType === 'معمولی'} onChange={() => handleTargetChange('meterType', 'معمولی')} /> معمولی</label>
                            </div>
                        </div>
                        <div>
                            <label className="font-medium">کلاس مشترک</label>
                            <div className="grid grid-cols-3 gap-2 mt-1">
                                {CUSTOMER_CLASSES.map(c => <label key={c}><input type="checkbox" checked={newCampaign.target.classes.includes(c)} onChange={() => handleTargetChange('classes', c)} /> {c}</label>)}
                            </div>
                        </div>
                         <div>
                            <label className="font-medium">منطقه</label>
                            <div className="grid grid-cols-2 gap-2 mt-1">
                                {REGIONS.map(r => <label key={r}><input type="checkbox" checked={newCampaign.target.regions.includes(r)} onChange={() => handleTargetChange('regions', r)} /> {r}</label>)}
                            </div>
                        </div>
                    </div>
                    <Button onClick={handleSave} className="w-full">اجرای کمپین</Button>
                </div>
            </Modal>
        </Card>
    );
};

const AdminServiceRequests = () => {
    const { serviceRequests, setServiceRequests, customers } = React.useContext(AppContext);

    const handleStatusChange = (requestId, newStatus) => {
        setServiceRequests(serviceRequests.map(req => 
            req.id === requestId ? { ...req, status: newStatus } : req
        ));
    };
    
    const getStatusColor = (status) => {
        switch (status) {
            case 'ثبت شده': return 'bg-blue-200 text-blue-800 border-blue-400';
            case 'در حال بررسی': return 'bg-yellow-200 text-yellow-800 border-yellow-400';
            case 'حل شده': return 'bg-green-200 text-green-800 border-green-400';
            case 'بسته شده': return 'bg-gray-200 text-gray-800 border-gray-400';
            default: return 'bg-gray-200 text-gray-800 border-gray-400';
        }
    };

    return (
        <Card>
            <h3 className="text-xl font-bold mb-4">درخواست‌های خدمات دریافتی</h3>
            <div className="overflow-x-auto">
                <table className="w-full text-right">
                    <thead>
                        <tr className="border-b dark:border-gray-700">
                            <th className="p-2">شناسه درخواست</th>
                            <th className="p-2">مشترک</th>
                            <th className="p-2">نوع</th>
                            <th className="p-2">جزئیات</th>
                            <th className="p-2">وضعیت</th>
                        </tr>
                    </thead>
                    <tbody>
                        {serviceRequests.map(req => (
                            <tr key={req.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                                <td className="p-2">{req.id}</td>
                                <td className="p-2">{customers.find(c => c.id === req.customerId)?.name || req.customerId}</td>
                                <td className="p-2 font-semibold">{req.type}</td>
                                <td className="p-2 max-w-sm truncate">{req.details}</td>
                                <td className="p-2">
                                    <select 
                                        value={req.status} 
                                        onChange={(e) => handleStatusChange(req.id, e.target.value)}
                                        className={`p-1 rounded-md text-sm border ${getStatusColor(req.status)} dark:bg-gray-800`}
                                    >
                                        <option>ثبت شده</option>
                                        <option>در حال بررسی</option>
                                        <option>حل شده</option>
                                        <option>بسته شده</option>
                                    </select>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};

const AdminEnergyTrading = () => {
    const { energyTrades, setEnergyTrades, marketMatches, setMarketMatches, regionalSettings, setRegionalSettings, wallets, customers } = React.useContext(AppContext);
    const [selectedHour, setSelectedHour] = useState(new Date().getHours());

    const runMarketMatchForHour = useCallback((hourToMatch) => {
        let tradesToUpdate = JSON.parse(JSON.stringify(energyTrades));
        let newMatches = [];
        
        const bids = tradesToUpdate.filter(t => t.status === 'open' && t.hour === hourToMatch).sort((a,b) => b.price - a.price);
        const offers = tradesToUpdate.filter(t => t.status === 'open' && t.hour === hourToMatch).sort((a,b) => a.price - b.price);
        
        let i = 0;
        let j = 0;

        while(i < bids.length && j < offers.length) {
            const bid = bids[i];
            const offer = offers[j];

            if (bid.price >= offer.price) {
                const qty = Math.min(bid.kwh, offer.kwh);
                const clearingPrice = Math.round((bid.price + offer.price) / 2);

                newMatches.push({
                    id: marketMatches.length + newMatches.length + 1,
                    buyerId: bid.customerId,
                    sellerId: offer.customerId,
                    kwh: qty,
                    price: clearingPrice,
                    timestamp: new Date().toISOString(),
                    hour: hourToMatch
                });

                const originalBid = tradesToUpdate.find(t => t.id === bid.id);
                const originalOffer = tradesToUpdate.find(t => t.id === offer.id);
                if(originalBid) originalBid.kwh -= qty;
                if(originalOffer) originalOffer.kwh -= qty;

                if (originalBid && originalBid.kwh < 0.001) originalBid.status = 'matched';
                if (originalOffer && originalOffer.kwh < 0.001) originalOffer.status = 'matched';

                if (bids[i].kwh < 0.001) i++;
                if (offers[j].kwh < 0.001) j++;

            } else {
                break;
            }
        }
        
        setMarketMatches([...marketMatches, ...newMatches]);
        setEnergyTrades(tradesToUpdate);
        alert(`تطبیق بازار برای ساعت ${hourToMatch}:00 انجام شد! ${newMatches.length} تطبیق جدید یافت شد.`);

    }, [energyTrades, marketMatches, setEnergyTrades, setMarketMatches]);
    
    const handleSettingsChange = (region, key, value) => {
        setRegionalSettings(prev => ({
            ...prev,
            [region]: {
                ...prev[region],
                [key]: parseFloat(value) || 0
            }
        }));
    };

    const openTradesForHour = energyTrades.filter(t => t.status === 'open' && t.hour === selectedHour);
    
    const walletAnalytics = useMemo(() => {
        const total = { postAnte: 0, campaign: 0, bill: 0 };
        const byRegion = REGIONS.reduce((acc, r) => ({...acc, [r]: { postAnte: 0, campaign: 0, bill: 0, count: 0 }}), {});

        customers.forEach(customer => {
            const wallet = wallets.find(w => w.customerId === customer.id);
            if (wallet) {
                total.postAnte += wallet.balances.postAnte;
                total.campaign += wallet.balances.campaign;
                total.bill += wallet.balances.bill;

                if (byRegion[customer.region]) {
                    byRegion[customer.region].postAnte += wallet.balances.postAnte;
                    byRegion[customer.region].campaign += wallet.balances.campaign;
                    byRegion[customer.region].bill += wallet.balances.bill;
                    byRegion[customer.region].count++;
                }
            }
        });
        return { total, byRegion };
    }, [wallets, customers]);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="lg:col-span-2">
                 <h3 className="text-xl font-bold mb-4">تنظیمات انرژی منطقه‌ای</h3>
                 <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead><tr className="border-b dark:border-gray-700"><th>منطقه</th><th>انرژی قابل تحویل (kWh)</th><th>حجم معاملات اجباری (kWh)</th></tr></thead>
                        <tbody>
                            {Object.entries(regionalSettings).map(([region, settings]) => (
                                <tr key={region} className="border-b dark:border-gray-700">
                                    <td className="p-2 font-semibold">{region}</td>
                                    <td className="p-2"><input type="number" value={settings.deliverableEnergy} onChange={e => handleSettingsChange(region, 'deliverableEnergy', e.target.value)} className="w-full p-1 border rounded dark:bg-gray-700 dark:border-gray-600" /></td>
                                    <td className="p-2"><input type="number" value={settings.mandatoryTrade} onChange={e => handleSettingsChange(region, 'mandatoryTrade', e.target.value)} className="w-full p-1 border rounded dark:bg-gray-700 dark:border-gray-600" /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
            </Card>
            <Card className="lg:col-span-2">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold">نمای کلی بازار تجارت انرژی</h3>
                    <div className="flex items-center gap-4">
                        <select value={selectedHour} onChange={e => setSelectedHour(parseInt(e.target.value))} className="p-2 border rounded dark:bg-gray-700 dark:border-gray-600">
                            {Array.from({length: 24}, (_, i) => <option key={i} value={i}>{`ساعت ${i}:00`}</option>)}
                        </select>
                        <Button onClick={() => runMarketMatchForHour(selectedHour)} icon={Zap}>اجرای تطبیق برای ساعت انتخاب شده</Button>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <h4 className="font-semibold mb-2 text-center text-green-500">تقاضاها (خریداران)</h4>
                        <div className="overflow-y-auto h-64 p-2 border rounded dark:border-gray-600">
                            {openTradesForHour.filter(t => t.type === 'bid').map(t => (
                                <div key={t.id} className="p-1 text-sm flex justify-between"><span>{t.kwh} kWh</span><span>{t.price.toLocaleString()} ریال</span></div>
                            ))}
                        </div>
                    </div>
                    <div>
                        <h4 className="font-semibold mb-2 text-center text-red-500">عرضه‌ها (فروشندگان)</h4>
                        <div className="overflow-y-auto h-64 p-2 border rounded dark:border-gray-600">
                            {openTradesForHour.filter(t => t.type === 'offer').map(t => (
                                <div key={t.id} className="p-1 text-sm flex justify-between"><span>{t.kwh} kWh</span><span>{t.price.toLocaleString()} ریال</span></div>
                            ))}
                        </div>
                    </div>
                </div>
            </Card>
             <Card className="lg:col-span-2">
                 <h3 className="text-xl font-bold mb-4">تحلیل مالی و کیف پول‌ها</h3>
                 <div className="grid grid-cols-3 gap-4 text-center mb-4">
                    <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-lg">
                        <p className="text-gray-500">کل موجودی بازار</p>
                        <p className="text-2xl font-bold">{walletAnalytics.total.postAnte.toLocaleString('fa-IR')} ریال</p>
                    </div>
                    <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-lg">
                        <p className="text-gray-500">کل اعتبار کمپین</p>
                        <p className="text-2xl font-bold">{walletAnalytics.total.campaign.toLocaleString('fa-IR')} ریال</p>
                    </div>
                    <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-lg">
                        <p className="text-gray-500">کل موجودی حساب</p>
                        <p className="text-2xl font-bold">{walletAnalytics.total.bill.toLocaleString('fa-IR')} ریال</p>
                    </div>
                 </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                        <thead><tr className="border-b dark:border-gray-700"><th>منطقه</th><th>موجودی بازار</th><th>اعتبار کمپین</th><th>موجودی حساب</th></tr></thead>
                        <tbody>
                            {Object.entries(walletAnalytics.byRegion).map(([region, data]) => (
                                <tr key={region} className="border-b dark:border-gray-700">
                                    <td className="p-2 font-semibold">{region}</td>
                                    <td className="p-2">{data.postAnte.toLocaleString('fa-IR')}</td>
                                    <td className="p-2">{data.campaign.toLocaleString('fa-IR')}</td>
                                    <td className="p-2">{data.bill.toLocaleString('fa-IR')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
            </Card>
        </div>
    );
}

const CustomerManagement = () => {
    const { customers, usage, payments, serviceRequests, drParticipation, drPrograms } = React.useContext(AppContext);
    const [filter, setFilter] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    const filteredCustomers = customers.filter(c => 
        c.name.toLowerCase().includes(filter.toLowerCase()) ||
        c.id.toString().includes(filter) ||
        c.region.toLowerCase().includes(filter.toLowerCase())
    );

    const customerData = useMemo(() => {
        if (!selectedCustomer) return {};
        const customerUsage = usage.filter(u => u.customerId === selectedCustomer.id)
            .reduce((acc, u) => {
                const date = u.date;
                if (!acc[date]) acc[date] = { date, kwh: 0 };
                acc[date].kwh += u.kwh;
                return acc;
            }, {});
        
        const customerPayments = payments.filter(p => p.customerId === selectedCustomer.id);
        const customerRequests = serviceRequests.filter(s => s.customerId === selectedCustomer.id);
        const customerDRHistory = drParticipation.filter(p => p.customerId === selectedCustomer.id);

        return { customerUsage, customerPayments, customerRequests, customerDRHistory };
    }, [selectedCustomer, usage, payments, serviceRequests, drParticipation]);


    return (
        <Card>
            <h3 className="text-xl font-bold mb-4">مدیریت مشترکین</h3>
            <div className="mb-4">
                <input 
                    type="text"
                    placeholder="جستجو بر اساس نام، شناسه یا منطقه..."
                    value={filter}
                    onChange={e => setFilter(e.target.value)}
                    className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                />
            </div>
            <div className="overflow-x-auto h-[60vh]">
                <table className="w-full text-right">
                    <thead>
                        <tr className="border-b dark:border-gray-700">
                            <th className="p-2">شناسه</th><th className="p-2">نام</th><th className="p-2">منطقه</th><th className="p-2">کلاس</th><th className="p-2">کنتور</th><th className="p-2">عملیات</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredCustomers.map(c => (
                            <tr key={c.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                                <td className="p-2">{c.id}</td>
                                <td className="p-2 font-medium">{c.name}</td>
                                <td className="p-2">{c.region}</td>
                                <td className="p-2">{c.class}</td>
                                <td className="p-2">{c.meterType}</td>
                                <td className="p-2">
                                    <Button variant="ghost" onClick={() => setSelectedCustomer(c)}>مشاهده</Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {selectedCustomer && (
                <Modal isOpen={!!selectedCustomer} onClose={() => setSelectedCustomer(null)} title={`جزئیات برای ${selectedCustomer.name}`}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card>
                            <h4 className="font-bold text-lg mb-2">پروفایل</h4>
                            <p><strong>شناسه:</strong> {selectedCustomer.id}</p>
                            <p><strong>منطقه:</strong> {selectedCustomer.region}</p>
                            <p><strong>کلاس:</strong> {selectedCustomer.class}</p>
                            <p><strong>کنتور:</strong> {selectedCustomer.meterType}</p>
                            <p><strong>بار پایه:</strong> {selectedCustomer.baseline_kw} kW</p>
                            <p><strong>ایمیل:</strong> {selectedCustomer.email}</p>
                        </Card>
                        <div className="space-y-4">
                            <Card>
                                <h4 className="font-bold text-lg mb-2">مشارکت در پاسخگویی بار</h4>
                                {customerData.customerDRHistory.length > 0 ? (
                                    <ul className="text-sm space-y-1">
                                        {customerData.customerDRHistory.map(p => <li key={p.date}><strong>{drPrograms.find(dp => dp.id === p.programId)?.name}:</strong> {p.kwhSaved} kWh saved, {p.reward.toLocaleString()} IRR earned</li>)}
                                    </ul>
                                ) : <p>تاریخچه پاسخگویی بار وجود ندارد.</p>}
                            </Card>
                            <Card>
                                <h4 className="font-bold text-lg mb-2">درخواست‌های خدمات</h4>
                                {customerData.customerRequests.length > 0 ? (
                                    <ul className="text-sm space-y-1">
                                        {customerData.customerRequests.map(r => <li key={r.id}><strong>{r.type}:</strong> {r.status}</li>)}
                                    </ul>
                                ) : <p>هیچ درخواست خدماتی وجود ندارد.</p>}
                            </Card>
                        </div>
                        <Card className="md:col-span-2">
                             <h4 className="font-bold text-lg mb-2">مصرف اخیر (کیلووات ساعت)</h4>
                             <ResponsiveContainer width="100%" height={250}>
                                <BarChart data={Object.values(customerData.customerUsage).slice(-30)}>
                                    <XAxis dataKey="date" tick={{fontSize: 10}}/>
                                    <YAxis />
                                    <Tooltip />
                                    <Bar dataKey="kwh" fill="#8884d8" />
                                </BarChart>
                             </ResponsiveContainer>
                        </Card>
                    </div>
                </Modal>
            )}
        </Card>
    );
};

const AdvancedAnalyticsView = () => {
    const { drParticipation, drPrograms, customers, outages, setOutages, anomalies, setAnomalies, drTriggers, setDrTriggers } = React.useContext(AppContext);
    const [isTriggerModalOpen, setIsTriggerModalOpen] = useState(false);
    const [newTrigger, setNewTrigger] = useState({
        name: '',
        condition: { type: 'دما', operator: '>', value: 40 },
        action: { type: 'triggerDR', programId: drPrograms[0]?.id || 1 },
        status: 'فعال'
    });
    
    const reliabilityIndices = useMemo(() => {
        const totalCustomers = customers.length;
        if (totalCustomers === 0) return {};

        const system = outages.reduce((acc, outage) => {
            acc.totalInterruptions += outage.affectedCustomers;
            acc.customerMinutes += outage.affectedCustomers * outage.durationHours * 60;
            const avgLoad = customers.filter(c => c.region === outage.region).reduce((sum, c) => sum + c.baseline_kw, 0) / (customers.filter(c => c.region === outage.region).length || 1) / 24;
            acc.ens += outage.affectedCustomers * avgLoad * outage.durationHours;
            return acc;
        }, { totalInterruptions: 0, customerMinutes: 0, ens: 0 });

        const saidi = system.customerMinutes / totalCustomers;
        const saifi = system.totalInterruptions / totalCustomers;
        const ens = system.ens;
        const voll = ens * VOLL_RATE;

        return {
            system: { saidi: saidi.toFixed(2), saifi: saifi.toFixed(2), ens: ens.toFixed(2), voll: voll.toLocaleString('fa-IR') }
        };
    }, [outages, customers]);

    const handleOutageStatusChange = (id, newStatus) => {
        setOutages(outages.map(o => o.id === id ? { ...o, status: newStatus } : o));
    };

    const handleAnomalyStatusChange = (id, newStatus) => {
        setAnomalies(anomalies.map(a => a.id === id ? { ...a, status: newStatus } : a));
    };
    
    const handleSaveTrigger = () => {
        setDrTriggers([...drTriggers, { ...newTrigger, id: drTriggers.length + 1 }]);
        setIsTriggerModalOpen(false);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
             <Card className="lg:col-span-2">
                <h3 className="text-xl font-bold mb-4">شاخص‌های قابلیت اطمینان شبکه</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div><p className="text-gray-500">SAIDI (دقیقه)</p><p className="text-2xl font-bold">{reliabilityIndices.system?.saidi}</p></div>
                    <div><p className="text-gray-500">SAIFI</p><p className="text-2xl font-bold">{reliabilityIndices.system?.saifi}</p></div>
                    <div><p className="text-gray-500">ENS (MWh)</p><p className="text-2xl font-bold">{(reliabilityIndices.system?.ens / 1000).toFixed(2)}</p></div>
                    <div><p className="text-gray-500">VOLL (میلیون ریال)</p><p className="text-2xl font-bold">{(parseFloat(reliabilityIndices.system?.voll.replace(/,/g, '')) / 1000000).toFixed(2)}</p></div>
                </div>
            </Card>
            <Card>
                 <h3 className="text-xl font-bold mb-4">مدیریت قطعی برق</h3>
                 <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead><tr className="border-b dark:border-gray-700"><th>منطقه</th><th>مشترکین تحت تاثیر</th><th>وضعیت</th><th>زمان گزارش</th></tr></thead>
                        <tbody>
                            {outages.map(o => (
                                <tr key={o.id} className="border-b dark:border-gray-700">
                                    <td>{o.region}</td><td>{o.affectedCustomers}</td>
                                    <td>
                                        <select value={o.status} onChange={(e) => handleOutageStatusChange(o.id, e.target.value)} className="p-1 rounded-md text-sm bg-transparent">
                                            <option>گزارش شده</option><option>در حال بررسی</option><option>حل شده</option>
                                        </select>
                                    </td>
                                    <td>{new Date(o.timestamp).toLocaleString('fa-IR')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
            </Card>
            <Card>
                 <h3 className="text-xl font-bold mb-4">فعال‌سازی خودکار رویدادهای DR</h3>
                 <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead><tr className="border-b dark:border-gray-700"><th>نام قانون</th><th>شرط</th><th>عملیات</th><th>وضعیت</th></tr></thead>
                        <tbody>
                            {drTriggers.map(t => (
                                <tr key={t.id} className="border-b dark:border-gray-700">
                                    <td>{t.name}</td><td>{t.condition.type} {t.condition.operator} {t.condition.value}</td>
                                    <td>اجرای برنامه {t.action.programId}</td><td>{t.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
                 <Button onClick={() => setIsTriggerModalOpen(true)} className="mt-4 w-full" variant="secondary">قانون جدید</Button>
            </Card>
            <Card className="lg:col-span-2">
                 <h3 className="text-xl font-bold mb-4">تحلیل الگوهای رفتاری مشترکین</h3>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <h4 className="font-semibold mb-2">مشارکت در پاسخگویی بار</h4>
                        <p className="text-sm text-gray-500">درصد مشترکین هر کلاس که حداقل در یک رویداد شرکت کرده‌اند.</p>
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={CUSTOMER_CLASSES.map(c => ({name: c, 'مشارکت': Math.floor(Math.random() * 50) + 10}))}>
                                <XAxis dataKey="name" />
                                <YAxis unit="%" />
                                <Tooltip />
                                <Bar dataKey="مشارکت" fill="#82ca9d" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                     <div>
                        <h4 className="font-semibold mb-2">بخش‌بندی هوشمند</h4>
                         <ul className="space-y-2 text-sm">
                            <li className="flex justify-between p-2 bg-gray-100 dark:bg-gray-700 rounded"><span>وفاداران پاسخگویی بار</span> <span className="font-bold">۱۲ مشترک</span></li>
                            <li className="flex justify-between p-2 bg-gray-100 dark:bg-gray-700 rounded"><span>معامله‌گران فعال</span> <span className="font-bold">۸ مشترک</span></li>
                            <li className="flex justify-between p-2 bg-gray-100 dark:bg-gray-700 rounded"><span>در معرض خطر ریزش</span> <span className="font-bold">۵ مشترک</span></li>
                        </ul>
                    </div>
                 </div>
            </Card>
            <Card className="lg:col-span-2">
                 <h3 className="text-xl font-bold mb-4">تشخیص ناهنجاری</h3>
                 <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead><tr className="border-b dark:border-gray-700"><th>شناسه مشترک</th><th>تاریخ</th><th>توضیحات</th><th>وضعیت</th></tr></thead>
                        <tbody>
                            {anomalies.map(a => (
                                <tr key={a.id} className="border-b dark:border-gray-700">
                                    <td>{a.customerId}</td>
                                    <td>{a.date}</td>
                                    <td>{a.description}</td>
                                    <td>
                                        <select value={a.status} onChange={(e) => handleAnomalyStatusChange(a.id, e.target.value)} className="p-1 rounded-md text-sm bg-transparent">
                                            <option>پرچم‌گذاری شده</option>
                                            <option>در حال بررسی</option>
                                            <option>حل شده</option>
                                        </select>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
            </Card>
             <Modal isOpen={isTriggerModalOpen} onClose={() => setIsTriggerModalOpen(false)} title="ایجاد قانون فعال‌سازی خودکار">
                <div className="space-y-4">
                    <input type="text" placeholder="نام قانون" value={newTrigger.name} onChange={e => setNewTrigger({...newTrigger, name: e.target.value})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" />
                    <div className="grid grid-cols-3 gap-2">
                        <select value={newTrigger.condition.type} onChange={e => setNewTrigger({...newTrigger, condition: {...newTrigger.condition, type: e.target.value}})} className="p-2 border rounded dark:bg-gray-700 dark:border-gray-600"><option>دما</option><option>مصرف شبکه (MW)</option></select>
                        <select value={newTrigger.condition.operator} onChange={e => setNewTrigger({...newTrigger, condition: {...newTrigger.condition, operator: e.target.value}})} className="p-2 border rounded dark:bg-gray-700 dark:border-gray-600"><option>&gt;</option><option>&lt;</option><option>=</option></select>
                        <input type="number" placeholder="مقدار" value={newTrigger.condition.value} onChange={e => setNewTrigger({...newTrigger, condition: {...newTrigger.condition, value: e.target.value}})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600" />
                    </div>
                     <div>
                        <label>برنامه DR برای اجرا</label>
                        <select value={newTrigger.action.programId} onChange={e => setNewTrigger({...newTrigger, action: {...newTrigger.action, programId: e.target.value}})} className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600">
                            {drPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    </div>
                    <Button onClick={handleSaveTrigger} className="w-full">ذخیره قانون</Button>
                </div>
            </Modal>
        </div>
    );
};


const AdminView = () => {
    const [activeTab, setActiveTab] = useState('داشبورد');
    const tabs = {
        'داشبورد': { icon: BarChart2, view: <AdminDashboard /> },
        'مشترکین': { icon: Users, view: <CustomerManagement /> },
        'برنامه‌های پاسخگویی بار': { icon: Sliders, view: <DRProgramDesigner /> },
        'کمپین‌ها': { icon: Megaphone, view: <CampaignManager /> },
        'درخواست‌های خدمات': { icon: ClipboardList, view: <AdminServiceRequests /> },
        'تجارت انرژی': { icon: TrendingUp, view: <AdminEnergyTrading /> },
        'تحلیل‌های پیشرفته': { icon: Zap, view: <AdvancedAnalyticsView /> },
    };

    return (
        <div>
            <div className="mb-6">
                <div className="flex items-center space-x-2 space-x-reverse overflow-x-auto pb-2">
                    {Object.entries(tabs).map(([name, { icon: Icon }]) => (
                        <button key={name} onClick={() => setActiveTab(name)} className={`flex items-center px-4 py-2 font-medium text-sm rounded-md transition-colors duration-200 ${activeTab === name ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                            <Icon className="w-4 h-4 ml-2" />
                            {name}
                        </button>
                    ))}
                </div>
            </div>
            {tabs[activeTab].view}
        </div>
    );
};


// --- MAIN APP --- //
function App() {
    const [role, setRole] = useState('Consumer'); // Consumer, BackOffice, Admin
    const [selectedCustomerId, setSelectedCustomerId] = useState(5001);
    const [isDarkMode, setIsDarkMode] = useState(true);
    
    useEffect(() => {
        if (isDarkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        document.documentElement.lang = 'fa';
        document.documentElement.dir = 'rtl';
    }, [isDarkMode]);

    const context = React.useContext(AppContext);
    if (!context) {
        return <div className="flex items-center justify-center h-screen bg-gray-900 text-white">در حال بارگذاری...</div>;
    }
    const { customers } = context;

    const renderView = () => {
        if (role === 'Consumer') {
            const customer = customers.find(c => c.id === selectedCustomerId);
            return customer ? <ConsumerView customer={customer} /> : <p>در حال بارگذاری اطلاعات مشترک...</p>;
        }
        if (role === 'Admin' || role === 'BackOffice') {
            return <AdminView />;
        }
        return null;
    };

    return (
        <div dir="rtl" className="bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 min-h-screen font-sans">
            <header className="bg-white dark:bg-gray-800 shadow-md p-4 flex justify-between items-center">
                <div className="flex items-center space-x-4 space-x-reverse">
                    <Zap className="w-8 h-8 text-blue-500" />
                    <h1 className="text-2xl font-bold">سامانه الکترونیکی مدیریت انرژی  نظارت بر پاسخگویی بار (سامان)</h1>
                </div>
                <div className="flex items-center space-x-4 space-x-reverse">
                    <div className="flex items-center space-x-2 space-x-reverse bg-gray-200 dark:bg-gray-700 p-1 rounded-lg">
                        <button onClick={() => setRole('Consumer')} className={`px-3 py-1 text-sm font-semibold rounded-md ${role === 'Consumer' ? 'bg-blue-600 text-white' : ''}`}>مشترک</button>
                        <button onClick={() => setRole('BackOffice')} className={`px-3 py-1 text-sm font-semibold rounded-md ${role === 'BackOffice' ? 'bg-blue-600 text-white' : ''}`}>پشتیبانی</button>
                        <button onClick={() => setRole('Admin')} className={`px-3 py-1 text-sm font-semibold rounded-md ${role === 'Admin' ? 'bg-blue-600 text-white' : ''}`}>مدیر</button>
                    </div>

                    {role === 'Consumer' && customers.length > 0 && (
                        <select
                            value={selectedCustomerId}
                            onChange={(e) => setSelectedCustomerId(parseInt(e.target.value))}
                            className="bg-gray-200 dark:bg-gray-700 border-none rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500"
                        >
                            {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    )}
                    <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700">
                        {isDarkMode ? <Sun className="w-5 h-5"/> : <Moon className="w-5 h-5"/>}
                    </button>
                    <Bell className="w-6 h-6 cursor-pointer"/>
                    <User className="w-6 h-6 cursor-pointer"/>
                </div>
            </header>
            <main className="p-6">
                {renderView()}
            </main>
        </div>
    );
}

// Wrap the main App with the provider
const Root = () => (
    <AppProvider>
        <App />
    </AppProvider>
);

export default Root;
