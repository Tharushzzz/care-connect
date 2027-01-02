

const Support = () => {
  return (
    <div id="support" className="flex items-center justify-center h-fit py-10 md:h-158  px-3 md:px-0 bg-linear-to-b from-[#A5CACA] to-[#EAF6FB]">

      <div className="flex flex-col relative gap-2 md:gap-5 md:px-20 md:py-20 py-20 items-center justify-between md:w-250 md:h-100 h-fit md:mx-10 lg:mx-0  rounded-[50px] shadow-[0_20px_80px_rgba(2,132,199,0.4)] bg-[radial-gradient(circle_at_center,#4fd1ff_0%,#0284c7_50%,#075985_100%)]">

        <div className="lg:text-[45px] md:text-2xl text-lg text-white font-semibold">
            Your loved one deserves the best care.
        </div>
        <div className="lg:text-[20px] md:text-2xl text-sm text-white text-center px-10 md:px-20 font-normal">
            Join thousands of families who trust CareConnect for safe, reliable, and professional caregiving services.
        </div>
        <a href="mailto:support@careconnect.com">
          <div className="flex justify-center items-center md:py-2 px-8 border-2 border-white rounded-3xl shadow-2xl hover:shadow-lg hover:bg-[#0686CD] transition-all ease-in-out cursor-pointer ">
            <span className="md:text-xl text-lg text-white font-medium">Contact Support </span>
          </div>
        </a>
        <div className="w-40 h-40 bg-white/10 rounded-full absolute -top-8 -left-8"></div>
        <div className="w-40 h-40 bg-white/10 rounded-full absolute -bottom-8 -right-8 hidden lg:block"></div>
      </div>
    </div>
  )
}

export default Support
