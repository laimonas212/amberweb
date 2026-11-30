import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
	ArrowRight,
	ArrowUpRight,
	ChevronLeft,
	ChevronRight,
	Code2,
	Monitor,
	Smartphone,
	Tablet,
	Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

import projects, { Project } from "./Projects";
import DeferredParticlesBackground from "./DeferredParticlesBackground";

interface HeroSectionProps {
	h1?: string;
	introText?: string;
}

type Device = "desktop" | "tablet" | "mobile";

const PROJECT_ORDER = ["smokedrop", "inviteu", "dusttoriches"];

const ROTATION_INTERVAL = 6000;

const deviceOptions = [
	{ id: "desktop" as Device, icon: Monitor, label: "Desktop" },
	{ id: "tablet" as Device, icon: Tablet, label: "Tablet" },
	{ id: "mobile" as Device, icon: Smartphone, label: "Mobile" },
];

const HeroSection: React.FC<HeroSectionProps> = ({ h1, introText }) => {
	const shouldReduceMotion = useReducedMotion();
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

	const featuredProjects = PROJECT_ORDER.map((id) =>
		(projects as Project[]).find((project) => project.id === id),
	).filter((project): project is Project => Boolean(project));

	const [activeIndex, setActiveIndex] = useState(0);
	const [device, setDevice] = useState<Device>("desktop");
	const [isPaused, setIsPaused] = useState(false);
	const [manualDevice, setManualDevice] = useState(false);

	const activeProject = featuredProjects[activeIndex];

	// Automatically adapt device to viewport
	useEffect(() => {
		const updateDevice = () => {
			const width = window.innerWidth;

			if (width < 640) {
				setDevice("mobile");
				setManualDevice(false);
			} else if (width < 1024) {
				setDevice("tablet");
				setManualDevice(false);
			} else if (!manualDevice) {
				setDevice("desktop");
			}
		};

		updateDevice();
		window.addEventListener("resize", updateDevice);

		return () => window.removeEventListener("resize", updateDevice);
	}, [manualDevice]);

	// Automatically rotate projects
	useEffect(() => {
		if (isPaused || shouldReduceMotion || featuredProjects.length <= 1) {
			return;
		}

		timerRef.current = setInterval(() => {
			setActiveIndex(
				(current) => (current + 1) % featuredProjects.length,
			);
		}, ROTATION_INTERVAL);

		return () => {
			if (timerRef.current) clearInterval(timerRef.current);
		};
	}, [isPaused, shouldReduceMotion, featuredProjects.length]);

	// Preload project images
	useEffect(() => {
		featuredProjects.forEach((project) => {
			const images = project.images as {
				desktop: string;
				tablet?: string;
				mobile?: string;
			};

			[images.desktop, images.tablet, images.mobile]
				.filter(Boolean)
				.forEach((src) => {
					const img = new Image();
					img.src = src!;
				});
		});
	}, []);

	const changeProject = (direction: number) => {
		setActiveIndex(
			(current) =>
				(current + direction + featuredProjects.length) %
				featuredProjects.length,
		);
	};

	const selectDevice = (nextDevice: Device) => {
		setDevice(nextDevice);
		setManualDevice(true);
	};

	const getProjectImage = (project: Project, currentDevice: Device) => {
		const images = project.images as {
			desktop: string;
			tablet?: string;
			mobile?: string;
		};

		if (currentDevice === "mobile") {
			return images.mobile || images.tablet || images.desktop;
		}

		if (currentDevice === "tablet") {
			return images.tablet || images.desktop;
		}

		return images.desktop;
	};

	const image = activeProject ? getProjectImage(activeProject, device) : "";

	return (
		<section className="relative isolate flex min-h-[760px] items-center overflow-hidden bg-dark-surface pb-20 pt-32 lg:min-h-[850px] lg:pb-28 lg:pt-40">
			{/* Background */}
			<div className="pointer-events-none absolute inset-0 z-0">
				<DeferredParticlesBackground />

				<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_45%,rgba(60,80,200,0.14)_0%,transparent_65%)]" />

				<div className="absolute -right-40 top-1/4 h-[550px] w-[550px] rounded-full bg-electric-blue/[0.08] blur-[150px]" />

				<div className="absolute -left-40 bottom-0 h-[450px] w-[450px] rounded-full bg-neon-purple/[0.07] blur-[150px]" />

				<div className="absolute inset-0 bg-gradient-to-b from-dark-surface/10 via-transparent to-dark-surface" />
			</div>

			<div className="container relative z-10 mx-auto px-4">
				<div className="grid items-center gap-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 xl:gap-16">
					{/* LEFT CONTENT */}
					<motion.div
						initial={
							shouldReduceMotion ? false : { opacity: 0, y: 25 }
						}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8 }}
						className="mx-auto max-w-xl text-center lg:mx-0 lg:text-left"
					>
						<div className="mb-8 inline-flex items-center gap-2 rounded-full border border-electric-blue/20 bg-electric-blue/[0.08] px-4 py-2.5 backdrop-blur-md">
							<Sparkles className="h-4 w-4 text-electric-blue" />
							<span className="text-xs font-semibold uppercase tracking-[0.16em] text-white/75">
								Web design & development
							</span>
						</div>

						<h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-[3.6rem] xl:text-[4.2rem]">
							{h1 ? (
								h1
							) : (
								<>
									Svetainės, kurios{" "}
									<span className="bg-gradient-to-r from-electric-blue via-[#8B7CFF] to-neon-purple bg-clip-text text-transparent">
										kuria daugiau
									</span>{" "}
									nei pirmą įspūdį.
								</>
							)}
						</h1>

						<p className="mx-auto mt-7 max-w-lg text-base leading-[1.8] text-white/60 sm:text-lg lg:mx-0">
							{introText ||
								"Kuriame modernias, greitas ir išskirtines interneto svetaines, kurios ne tik atrodo puikiai, bet ir padeda jūsų verslui augti."}
						</p>

						{/* CTA */}
						<div className="mt-10 flex flex-col items-center gap-4 sm:flex-row lg:justify-start">
							<Link
								to="/kontaktai"
								className="button-primary group inline-flex min-h-14 items-center justify-center gap-3 px-7 text-white"
							>
								Pradėkime projektą
								<ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
							</Link>

							<Link
								to="/projektai"
								className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/[0.04] px-7 text-sm font-semibold text-white transition-all duration-300 hover:border-electric-blue/50 hover:bg-white/[0.08]"
							>
								<Code2 className="h-5 w-5 text-electric-blue" />
								Mūsų darbai
							</Link>
						</div>

						{/* Small trust indicators */}
						<div className="mt-12 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 border-t border-white/[0.08] pt-7 text-xs font-medium text-white/45 lg:justify-start">
							<span>Individualus dizainas</span>
							<span className="hidden h-1 w-1 rounded-full bg-electric-blue/60 sm:block" />
							<span>SEO optimizacija</span>
							<span className="hidden h-1 w-1 rounded-full bg-electric-blue/60 sm:block" />
							<span>Responsive</span>
						</div>
					</motion.div>

					{/* RIGHT SHOWCASE */}
					{activeProject && (
						<motion.div
							initial={
								shouldReduceMotion
									? false
									: { opacity: 0, x: 35 }
							}
							animate={{ opacity: 1, x: 0 }}
							transition={{ duration: 0.9, delay: 0.15 }}
							className="relative mx-auto w-full max-w-[720px]"
							onMouseEnter={() => setIsPaused(true)}
							onMouseLeave={() => setIsPaused(false)}
							onFocusCapture={() => setIsPaused(true)}
							onBlurCapture={(event) => {
								if (
									!event.currentTarget.contains(
										event.relatedTarget,
									)
								) {
									setIsPaused(false);
								}
							}}
						>
							{/* Glow behind mockup */}
							<div className="pointer-events-none absolute left-1/2 top-1/2 h-[75%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-electric-blue/[0.10] blur-[90px]" />

							{/* Device selector */}
							{/* <div className="relative z-20 mb-7 flex justify-center">
								<div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1.5 backdrop-blur-xl">
									{deviceOptions.map((option) => {
										const Icon = option.icon;
										const selected = device === option.id;

										return (
											<button
												key={option.id}
												type="button"
												onClick={() =>
													selectDevice(option.id)
												}
												aria-label={option.label}
												aria-pressed={selected}
												className={`flex h-10 items-center gap-2 rounded-lg px-3 transition-all duration-300 sm:px-4 ${
													selected
														? "bg-electric-blue/15 text-electric-blue shadow-[inset_0_0_0_1px_rgba(0,200,255,0.18)]"
														: "text-white/40 hover:bg-white/[0.05] hover:text-white"
												}`}
											>
												<Icon size={17} />
											</button>
										);
									})}
								</div>
							</div> */}

							{/* Mockup stage */}
							<div className="relative flex min-h-[390px] items-center justify-center sm:min-h-[440px] lg:min-h-[470px]">
								<AnimatePresence mode="wait">
									<motion.div
										key={`${device}-${activeProject.id}`}
										initial={
											shouldReduceMotion
												? false
												: {
														opacity: 0,
														y: 15,
														scale: 0.96,
													}
										}
										animate={{ opacity: 1, y: 0, scale: 1 }}
										exit={
											shouldReduceMotion
												? { opacity: 1 }
												: {
														opacity: 0,
														y: -10,
														scale: 0.97,
													}
										}
										transition={{ duration: 0.45 }}
										className="flex w-full items-center justify-center"
									>
										{device === "desktop" && (
											<div className="w-full max-w-[680px]">
												{/* Browser frame */}
												<div className="overflow-hidden rounded-xl border border-white/15 bg-[#111420] shadow-[0_30px_100px_rgba(0,0,0,0.55)]">
													<div className="flex h-10 items-center gap-2 border-b border-white/10 bg-[#191d2b] px-4">
														<div className="flex gap-1.5">
															<span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
															<span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
															<span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
														</div>

														<div className="mx-auto max-w-[55%] flex-1 truncate rounded-md border border-white/[0.05] bg-black/20 px-3 py-1 text-center text-[10px] text-white/35">
															{
																activeProject.title
															}
														</div>
													</div>

													<div className="relative aspect-[16/10] overflow-hidden bg-[#0b0d14]">
														<img
															src={image}
															alt={`${activeProject.title} desktop svetainės dizainas`}
															className="h-full w-full object-cover object-top"
															loading="eager"
															fetchPriority={
																activeIndex ===
																0
																	? "high"
																	: "auto"
															}
														/>
														<div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 to-transparent" />
													</div>
												</div>

												{/* Monitor stand */}
												<div className="mx-auto h-9 w-16 bg-gradient-to-b from-[#323747] to-[#191c29]" />
												<div className="mx-auto h-2 w-36 rounded-t-lg bg-gradient-to-b from-[#3b4050] to-[#222634] shadow-[0_8px_20px_rgba(0,0,0,0.4)]" />
											</div>
										)}

										{device === "tablet" && (
											<div className="w-[78%] max-w-[480px]">
												<div className="rounded-[25px] border-[7px] border-[#303442] bg-[#10131c] p-1 shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
													<div className="relative aspect-[4/3] overflow-hidden rounded-[13px] bg-[#0b0d14]">
														<img
															src={image}
															alt={`${activeProject.title} planšetės vaizdas`}
															className="h-full w-full object-cover object-top"
														/>
													</div>
												</div>
											</div>
										)}

										{device === "mobile" && (
											<div className="w-[215px] sm:w-[245px]">
												<div className="relative rounded-[38px] border-[7px] border-[#343846] bg-[#0b0d14] p-[4px] shadow-[0_35px_100px_rgba(0,0,0,0.65)]">
													<div className="relative aspect-[9/19.5] overflow-hidden rounded-[28px] bg-[#111420]">
														<img
															src={image}
															alt={`${activeProject.title} mobilus svetainės dizainas`}
															className="h-full w-full object-cover object-top"
														/>

														{/* Dynamic island */}
														<div className="pointer-events-none absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
													</div>
												</div>
											</div>
										)}
									</motion.div>
								</AnimatePresence>
							</div>

							{/* Project information */}
							<div className="relative z-10 mx-auto mt-8 max-w-[620px]">
								<div className="flex items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
									<div className="min-w-0">
										<div className="mb-2 flex items-center gap-3">
											<span className="text-[10px] font-bold uppercase tracking-[0.2em] text-electric-blue">
												Mūsų projektai
											</span>
											<span className="text-[10px] text-white/30">
												{String(
													activeIndex + 1,
												).padStart(2, "0")}{" "}
												/{" "}
												{String(
													featuredProjects.length,
												).padStart(2, "0")}
											</span>
										</div>

										<Link
											to={`/projektai/${activeProject.id}`}
											className="group inline-flex max-w-full items-center gap-2 text-lg font-bold text-white transition-colors hover:text-electric-blue sm:text-xl"
										>
											<span className="truncate">
												{activeProject.title}
											</span>
											<ArrowUpRight
												size={18}
												className="shrink-0 text-electric-blue transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
											/>
										</Link>
									</div>

									{/* Navigation */}
									<div className="flex shrink-0 items-center gap-2">
										<button
											type="button"
											onClick={() => changeProject(-1)}
											aria-label="Ankstesnis projektas"
											className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60 transition-all hover:border-electric-blue/40 hover:text-electric-blue"
										>
											<ChevronLeft size={19} />
										</button>

										<button
											type="button"
											onClick={() => changeProject(1)}
											aria-label="Kitas projektas"
											className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60 transition-all hover:border-electric-blue/40 hover:text-electric-blue"
										>
											<ChevronRight size={19} />
										</button>
									</div>
								</div>

								{/* Progress indicators */}
								<div className="mt-6 flex gap-2">
									{featuredProjects.map((project, index) => (
										<button
											key={project.id}
											type="button"
											onClick={() =>
												setActiveIndex(index)
											}
											aria-label={`Rodyti ${project.title}`}
											aria-current={
												activeIndex === index
													? "true"
													: undefined
											}
											className="group relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
										>
											{activeIndex === index && (
												<motion.div
													key={`${activeProject.id}-${isPaused}`}
													initial={{ width: "0%" }}
													animate={{
														width:
															isPaused ||
															shouldReduceMotion
																? "0%"
																: "100%",
													}}
													transition={{
														duration:
															ROTATION_INTERVAL /
															1000,
														ease: "linear",
													}}
													className="absolute inset-y-0 left-0 rounded-full bg-electric-blue"
												/>
											)}
										</button>
									))}
								</div>
							</div>
						</motion.div>
					)}
				</div>
			</div>

			{/* Bottom fade */}
			<div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-24 bg-gradient-to-t from-dark-surface to-transparent" />
		</section>
	);
};

export default HeroSection;
