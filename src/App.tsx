import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import BookIntro from "./components/BookIntro";
import HomeScreen from "./screens/HomeScreen";
import ReaderScreen from "./screens/ReaderScreen";
import SearchScreen from "./screens/SearchScreen";
import BookmarksScreen from "./screens/BookmarksScreen";
import MarkierungenScreen from "./screens/MarkierungenScreen";
import ChatListScreen from "./screens/ChatListScreen";
import ChatScreen from "./screens/ChatScreen";
import SettingsScreen from "./screens/SettingsScreen";
import AboutScreen from "./screens/AboutScreen";
import LearnScreen from "./screens/LearnScreen";
import ExploreScreen from "./screens/ExploreScreen";
import LeseplanScreen from "./screens/LeseplanScreen";
import LandkarteScreen from "./screens/LandkarteScreen";
import AbzeichenScreen from "./screens/AbzeichenScreen";
import RueckblickScreen from "./screens/RueckblickScreen";
import ZeitstrahlScreen from "./screens/ZeitstrahlScreen";
import GebetScreen from "./screens/GebetScreen";
import GamesHomeScreen from "./screens/games/GamesHomeScreen";
import QuizScreen from "./screens/games/QuizScreen";
import TabuScreen from "./screens/games/TabuScreen";
import HeadsUpScreen from "./screens/games/HeadsUpScreen";
import SpionScreen from "./screens/games/SpionScreen";
import FakeFaktScreen from "./screens/games/FakeFaktScreen";
import FakeFaktPartyScreen from "./screens/games/FakeFaktPartyScreen";
import ReadingProgressScreen from "./screens/ReadingProgressScreen";
import StilleZeitScreen from "./screens/StilleZeitScreen";
import StilleZeitListScreen from "./screens/StilleZeitListScreen";
import FreundeScreen from "./screens/FreundeScreen";
import FreundDetailScreen from "./screens/FreundDetailScreen";
import LesegruppeDetailScreen from "./screens/LesegruppeDetailScreen";

export default function App() {
  return (
    <>
      <BookIntro />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/lesen" element={<ReaderScreen />} />
          <Route path="/lesen/:osis/:kapitel" element={<ReaderScreen />} />
          <Route path="/suche" element={<SearchScreen />} />
          <Route path="/lesezeichen" element={<BookmarksScreen />} />
          <Route path="/markierungen" element={<MarkierungenScreen />} />
          <Route path="/chat" element={<ChatListScreen />} />
          <Route path="/chat/:id" element={<ChatScreen />} />
          <Route path="/lernen" element={<LearnScreen />} />
          <Route path="/erforschen" element={<ExploreScreen />} />
          <Route path="/spiele" element={<GamesHomeScreen />} />
          <Route path="/spiele/quiz" element={<QuizScreen />} />
          <Route path="/spiele/tabu" element={<TabuScreen />} />
          <Route path="/spiele/headsup" element={<HeadsUpScreen />} />
          <Route path="/spiele/spion" element={<SpionScreen />} />
          <Route path="/spiele/fakefakt" element={<FakeFaktScreen />} />
          <Route path="/spiele/fakefakt/party" element={<FakeFaktPartyScreen />} />
          <Route path="/fortschritt" element={<ReadingProgressScreen />} />
          <Route path="/stillezeit" element={<StilleZeitListScreen />} />
          <Route path="/stillezeit/kapitel/:osis/:kapitel" element={<StilleZeitListScreen />} />
          <Route path="/stillezeit/:osis/:kapitel" element={<StilleZeitScreen />} />
          <Route path="/stillezeit-eintrag/:id" element={<StilleZeitScreen />} />
          <Route path="/freunde" element={<FreundeScreen />} />
          <Route path="/freunde/:id" element={<FreundDetailScreen />} />
          <Route path="/freunde/gruppen/:id" element={<LesegruppeDetailScreen />} />
          <Route path="/leseplan" element={<LeseplanScreen />} />
          <Route path="/landkarte" element={<LandkarteScreen />} />
          <Route path="/abzeichen" element={<AbzeichenScreen />} />
          <Route path="/rueckblick" element={<RueckblickScreen />} />
          <Route path="/zeitstrahl" element={<ZeitstrahlScreen />} />
          <Route path="/gebet" element={<GebetScreen />} />
          <Route path="/einstellungen" element={<SettingsScreen />} />
          <Route path="/ueber" element={<AboutScreen />} />
        </Route>
      </Routes>
    </>
  );
}
