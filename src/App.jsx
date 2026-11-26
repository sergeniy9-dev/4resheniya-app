import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Hero from "./components/Hero";
import Constructor from "./components/Constructor";
import Header from "./components/Header";
import Services from "./components/Services";
import useSmoothScroll from "./hooks/useSmoothScroll";
import useReveal from "./hooks/useReveal";
import Contacts from "./components/Contacts";
import Projects from "./components/Projects";
import About from "./components/About";
import QualityStandard from "./components/QualityStandard";
import ConsentBanner from "./components/ConsentBanner";
import { initAttribution } from "./services/attributionService";
const Design3D = lazy(() => import("./pages/Design3D"));
const Design3DApp = lazy(() => import("./pages/Design3DApp"));
const VisionPage = lazy(() => import("./pages/vision/VisionPage"));

function MainPage() {
  useReveal();
  useSmoothScroll();
  
  return (
    <>
      <ConsentBanner />
      <Header />
      <Hero />
      <About />
      <Projects />
      <Services />
      <QualityStandard />
      <Constructor />
      <Contacts />
    </>
  );
}

export default function App() {
  useEffect(() => {
    initAttribution();
  }, []);
  
  return (
    <Router>
      <Suspense fallback={<div role="status" style={{padding:32,background:"#17232b",color:"#d5b276",minHeight:"100dvh"}}>Открываем рабочее пространство…</div>}>
      <Routes>
        <Route path="/" element={<MainPage />} />
        <Route path="/design3d" element={<Design3D />} />
        <Route path="/design3d-app" element={<Design3DApp />} />
        <Route path="/vision" element={<VisionPage />} />
      </Routes>
      </Suspense>
    </Router>
  );
}
