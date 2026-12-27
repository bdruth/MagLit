import TopRightButtons from "../components/home/TopRightButtons";
import { toast, ToastContainer } from "react-toastify";
import PasswordForm from "../components/home/PasswordForm";
import { navbarState } from "../atoms/navbarAtom";
import { BsFillGridFill } from "react-icons/bs";
import { useSwipeable } from "react-swipeable";
import MainLogo from "../components/home/MainLogo";
import { getBaseUrl } from "../utils/config";
import { useRouter } from "next/router";
import { useRecoilState } from "recoil";
import { useState } from "react";
import { StatusCodes } from "http-status-codes";

const RedirectPage = ({ slug, lookupUnavailable }) => {
  const [navbarOpen, setNavbarOpen] = useRecoilState(navbarState);
  const handlers = useSwipeable({
    onSwipedLeft: (e) => {
      setNavbarOpen(true);
    },
  });

  const router = useRouter();
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    await fetch("/api/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ slug, password }),
    })
      .then((response) => {
        if (!response.ok) {
          return response.json().then((response) => {
            throw new Error(response.message);
          });
        } else {
          return response.json();
        }
      })
      .then((data) => {
        router.push(data?.linkData?.link);
      })
      .catch((error) => {
        console.log("🚀 => file: [slug].jsx:61 => error", error);
        toast.error(error.message);
      });
  };

  return (
    <div
      className={`${
        navbarOpen ? "scale-90 blur-lg" : "scale-100 blur-none"
      } animate flex h-screen flex-col items-center justify-center gap-y-10 overflow-hidden bg-slate-50 dark:bg-stone-900`}
    >
      <TopRightButtons
        navbarOpen={navbarOpen}
        setNavbarOpen={setNavbarOpen}
        cardsOpen={false}
      />

      <ToastContainer
        position="top-center"
        autoClose={3000}
        hideProgressBar={true}
        newestOnTop={true}
        closeOnClick
        theme="colored"
        pauseOnFocusLoss
        draggable
        pauseOnHover
        limit={2}
      />

      <div className="flex w-full flex-col items-center justify-center gap-y-10">
        <MainLogo />
        {lookupUnavailable ? (
          <p role="status">Link lookup is temporarily unavailable.</p>
        ) : (
          <PasswordForm
            password={password}
            setPassword={setPassword}
            handleSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  );
};

export default RedirectPage;

export async function getServerSideProps({ params, res }) {
  const { slug } = params;
  const BASE_URL = getBaseUrl();

  try {
    const port = Number(process.env.PORT || 3000);
    const response = await fetch(`http://127.0.0.1:${port}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, password: "" }),
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === StatusCodes.NOT_FOUND) return { notFound: true };
    if (response.status === StatusCodes.UNAUTHORIZED) {
      return { props: { slug, BASE_URL } };
    }

    if (response.ok) {
      const { linkData } = await response.json();
      if (typeof linkData?.link === "string" && linkData.link.length > 0) {
        res.setHeader("Cache-Control", "s-maxage=176400");
        return { redirect: { destination: linkData.link, permanent: false } };
      }
    }
  } catch {
    // A failed lookup must never become an empty redirect.
  }

  res.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
  res.setHeader("Cache-Control", "no-store");
  return { props: { slug, BASE_URL, lookupUnavailable: true } };
}
